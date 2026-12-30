import axios, { AxiosError } from 'axios'
import type { InternalAxiosRequestConfig } from 'axios'
import { useAuthStore } from '../store/authStore'

const API_URL = import.meta.env.VITE_API_URL || '/api'
/** Com menos que isso para expirar, a próxima requisição renova a sessão antes de seguir. */
const RENEW_BEFORE_MS = 30 * 60 * 1000

type RetryableRequest = InternalAxiosRequestConfig & { _retried?: boolean }

export const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
})

function expiresAt(token: string): number | null {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null
  } catch {
    return null
  }
}

let renewal: Promise<void> | null = null

/** Uma renovação por vez: o backend encerra o token anterior assim que emite o novo. */
function renewSession(token: string): Promise<void> {
  renewal ??= axios
    .post<{ accessToken: string }>(`${API_URL}/auth/refresh`, {}, { headers: { Authorization: `Bearer ${token}` } })
    .then(({ data }) => {
      if (useAuthStore.getState().token === token) useAuthStore.setState({ token: data.accessToken })
    })
    .catch(() => {
      // O token atual continua valendo até expirar; o 401 é tratado na resposta.
    })
    .finally(() => { renewal = null })
  return renewal
}

api.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  if (config.url === '/auth/login') return config

  const token = useAuthStore.getState().token
  const expiration = token ? expiresAt(token) : null
  const remaining = expiration === null ? Infinity : expiration - Date.now()
  if (token && config.url !== '/auth/logout' && remaining > 0 && remaining < RENEW_BEFORE_MS) await renewSession(token)

  const current = useAuthStore.getState().token
  if (current) config.headers.Authorization = `Bearer ${current}`
  return config
})

function endSession() {
  useAuthStore.getState().clearAuth()
  if (window.location.pathname !== '/login') window.location.href = '/login'
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const request = error.config as RetryableRequest | undefined
    // Senha incorreta é tratada pela tela de login, sem recarregar a página.
    if (error.response?.status !== 401 || !request || request.url === '/auth/login') return Promise.reject(error)

    if (!request._retried) {
      if (renewal) await renewal
      // Outra aba pode ter renovado a sessão.
      await useAuthStore.persist.rehydrate()
      const current = useAuthStore.getState().token
      if (current && request.headers.Authorization !== `Bearer ${current}`) {
        request._retried = true
        return api(request)
      }
    }

    endSession()
    return Promise.reject(error)
  },
)
