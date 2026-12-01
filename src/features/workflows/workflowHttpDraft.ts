/** Contrato visual da Fase 3E. O servidor continua sendo a autoridade da allowlist. */
export type HttpDraft = {
  url: string
  method: 'GET' | 'POST' | 'PATCH'
  secretEnv?: string
  body?: Record<string, unknown>
}

export function validateHttpDraft(input: {
  url?: string; method?: string; secretEnv?: string; bodyText?: string
}): HttpDraft {
  const method = input.method ?? 'GET'
  if (method !== 'GET' && method !== 'POST' && method !== 'PATCH') throw new Error('Método HTTP inválido.')
  const raw = (input.url ?? '').trim()
  if (!raw || raw.length > 2048) throw new Error('Informe uma URL HTTPS de até 2048 caracteres.')
  let url: URL
  try { url = new URL(raw) } catch { throw new Error('URL inválida.') }
  if (url.protocol !== 'https:' || (url.port && url.port !== '443')) throw new Error('Somente HTTPS na porta 443.')
  if (url.username || url.password || url.hash) throw new Error('Não inclua credenciais ou fragmentos na URL.')
  const host = url.hostname.toLowerCase().replace(/\.$/, '')
  if (!host.includes('.') || /(^|\.)(localhost|local|internal)$/.test(host) || /^\d+(\.\d+){3}$/.test(host)) {
    throw new Error('Informe um hostname DNS público autorizado pelo servidor.')
  }
  if (!/^[a-z0-9][a-z0-9.-]*[a-z0-9]$/.test(host)) throw new Error('Hostname inválido.')
  const secretEnv = (input.secretEnv ?? '').trim()
  if (secretEnv && !/^NEWFLOW_HTTP_SECRET_[A-Z0-9_]{1,80}$/.test(secretEnv)) {
    throw new Error('A referência deve começar com NEWFLOW_HTTP_SECRET_ e conter apenas letras maiúsculas, números e _.')
  }
  const bodyText = (input.bodyText ?? '').trim()
  if (method === 'GET' && bodyText) throw new Error('GET não permite body JSON.')
  let body: Record<string, unknown> | undefined
  if (bodyText) {
    if (bodyText.length > 8192) throw new Error('O JSON excede 8192 caracteres.')
    let parsed: unknown
    try { parsed = JSON.parse(bodyText) } catch { throw new Error('Body não é um JSON válido.') }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Body deve ser um objeto JSON.')
    body = parsed as Record<string, unknown>
  }
  return { url: raw, method, ...(secretEnv ? { secretEnv } : {}), ...(body ? { body } : {}) }
}

export function backendHttpElementConfig(http: HttpDraft) {
  return { automation: { enabled: true as const, type: 'http' as const, http } }
}
