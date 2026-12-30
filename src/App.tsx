import { lazy, Suspense, useMemo, useState } from 'react'
import { Routes, Route, Link, useNavigate, useLocation, useParams, Navigate } from 'react-router-dom'
import './styles/newflow-shell.css' /* NF4A_APPLIED */
import { useQuery } from '@tanstack/react-query'
import {
  Layout, Menu, Avatar, Dropdown, Typography, Tag,
  Button, Space, Divider, Spin, Switch, Input,
} from 'antd'
import {
  DashboardOutlined, CheckSquareOutlined,
  UserOutlined, LogoutOutlined, FolderOpenOutlined, TeamOutlined, SettingOutlined, GlobalOutlined,
  MenuFoldOutlined, MenuUnfoldOutlined, BellOutlined, AppstoreOutlined,
  PlusOutlined, RightOutlined, ArrowLeftOutlined, SearchOutlined,
} from '@ant-design/icons'

import { api } from './api/client'
import { useAuthStore } from './store/authStore'
import { LoginPage } from './pages/Login/LoginPage'
import { ProtectedRoute } from './components/ProtectedRoute'
import { logout } from './api/auth'
import { getConfigEnvironments, getEnvironmentProcessIds } from './api/configuration'

// Cada tela é baixada quando aberta; o editor BPMN só chega ao Studio.
const DashboardPage = lazy(() => import('./pages/Dashboard/DashboardPage').then((module) => ({ default: module.DashboardPage })))
const WorkflowsPage = lazy(() => import('./pages/Workflows/WorkflowsPage').then((module) => ({ default: module.WorkflowsPage })))
const WorkflowDetailPage = lazy(() => import('./pages/Workflows/WorkflowDetail').then((module) => ({ default: module.WorkflowDetailPage })))
const WorkflowNewPage = lazy(() => import('./pages/Workflows/WorkflowNew').then((module) => ({ default: module.WorkflowNewPage })))
const NotificationTemplatesPage = lazy(() => import('./pages/Notifications/NotificationTemplatesPage').then((module) => ({ default: module.NotificationTemplatesPage })))
const DocumentsPage = lazy(() => import('./pages/Documents').then((module) => ({ default: module.DocumentsPage })))
const DocumentNewPage = lazy(() => import('./pages/Documents/DocumentNew').then((module) => ({ default: module.DocumentNewPage })))
const DocumentDetailPage = lazy(() => import('./pages/Documents/DocumentDetail').then((module) => ({ default: module.DocumentDetailPage })))
const TasksPage = lazy(() => import('./pages/Tasks').then((module) => ({ default: module.TasksPage })))
const UsersPage = lazy(() => import('./pages/Users/UsersPage').then((module) => ({ default: module.UsersPage })))
const OrganizationPage = lazy(() => import('./pages/Admin/OrganizationPage').then((module) => ({ default: module.OrganizationPage })))
const MetadataPage = lazy(() => import('./pages/Admin/MetadataPage').then((module) => ({ default: module.MetadataPage })))
const EnvironmentSettingsPage = lazy(() => import('./pages/Admin/EnvironmentSettings').then((module) => ({ default: module.EnvironmentSettingsPage })))
const TenantsPage = lazy(() => import('./pages/Platform/TenantsPage').then((module) => ({ default: module.TenantsPage })))
const PlatformAdminsPage = lazy(() => import('./pages/Platform/PlatformAdminsPage').then((module) => ({ default: module.PlatformAdminsPage })))
const TenantUsersPage = lazy(() => import('./pages/Platform/TenantUsersPage').then((module) => ({ default: module.TenantUsersPage })))
const WorkflowStudioPage = lazy(() => import('./pages/Workflows/WorkflowStudioPage').then((module) => ({ default: module.WorkflowStudioPage })))
const ConfigurationWorkspace = lazy(() => import('./pages/Admin/ConfigurationWorkspace').then((module) => ({ default: module.ConfigurationWorkspace })))

const pageLoading = <div style={{ padding: 48, textAlign: 'center' }}><Spin /></div>

const { Header, Sider, Content } = Layout
const { Text } = Typography

function ProcessSettingsPage() {
  const { id } = useParams<{ id: string }>()
  const safeId = id && id !== 'undefined' ? id : undefined
  return <EnvironmentSettingsPage processId={safeId} />
}

type ScopeContextInfo = {
  accountLabel: string
  processLabel?: string
}

function normalizeRole(role?: string | null): string {
  return String(role ?? '').trim().toLowerCase()
}

function isAdminUser(user: any): boolean {
  const role = normalizeRole(user?.role)
  return role === 'admin'
}

function resolveAppContext(user: any): ScopeContextInfo {
  const accountLabel =
    user?.accountName ??
    user?.account?.name ??
    user?.companyName ??
    user?.tenantName ??
    user?.tenant?.name ??
    'Conta não identificada'

  const processLabel =
    user?.defaultProcessName ??
    user?.processName ??
    user?.process?.name

  return {
    accountLabel,
    processLabel,
  }
}

function resolveAccountId(user: { accountId?: string; tenantId?: string } | null): string {
  return user?.accountId ?? user?.tenantId ?? ''
}

function SidebarBrand({
  collapsed,
  title,
  subtitle,
  tagText,
  logoUrl,
  accent = '#1677ff',
}: {
  collapsed: boolean
  title: string
  subtitle: string
  tagText?: string
  logoUrl?: string
  accent?: string
}) {
  return (
    <div
      style={{
        padding: collapsed ? '16px 10px' : '18px 16px 16px',
        borderBottom: '1px solid rgba(255,255,255,0.08)',
        minHeight: 92,
        display: 'flex',
        alignItems: 'center',
        justifyContent: collapsed ? 'center' : 'flex-start',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: collapsed ? 0 : 12,
          width: '100%',
          justifyContent: collapsed ? 'center' : 'flex-start',
        }}
      >
        <div
          style={{
            width: 42,
            height: 42,
            minWidth: 42,
            borderRadius: 14,
            overflow: 'hidden',
            background: logoUrl ? '#ffffff' : `linear-gradient(135deg, ${accent} 0%, #69b1ff 100%)`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
          }}
        >
          {logoUrl ? (
            <img src={logoUrl} alt="Logo" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            <AppstoreOutlined style={{ color: '#fff', fontSize: 20 }} />
          )}
        </div>

        {!collapsed && (
          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              style={{
                color: '#fff',
                fontWeight: 700,
                fontSize: 15,
                lineHeight: 1.2,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {title}
            </div>
            <div
              style={{
                color: 'rgba(255,255,255,0.62)',
                fontSize: 12,
                marginTop: 2,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {subtitle}
            </div>
            {tagText && (
              <Tag color="blue" style={{ marginTop: 8, borderRadius: 999, fontSize: 10, paddingInline: 8 }}>
                {tagText}
              </Tag>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function SidebarUserCard({
  collapsed,
  name,
  role,
  accent = '#1677ff',
}: {
  collapsed: boolean
  name?: string
  role?: string
  accent?: string
}) {
  return (
    <div
      style={{
        margin: collapsed ? '12px 8px 14px' : '12px 12px 14px',
        padding: collapsed ? '10px 0' : '12px',
        borderRadius: 16,
        background: 'rgba(255,255,255,0.06)',
        border: '1px solid rgba(255,255,255,0.08)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: collapsed ? 'center' : 'flex-start',
        gap: collapsed ? 0 : 10,
      }}
    >
      <Avatar icon={<UserOutlined />} style={{ background: accent, boxShadow: '0 6px 18px rgba(0,0,0,0.18)' }} />
      {!collapsed && (
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              color: '#fff',
              fontSize: 13,
              fontWeight: 600,
              lineHeight: 1.2,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {name ?? 'Usuário'}
          </div>
          <div
            style={{
              color: 'rgba(255,255,255,0.6)',
              fontSize: 11,
              marginTop: 2,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {role ?? 'Perfil'}
          </div>
        </div>
      )}
    </div>
  )
}

function SidebarScopeCard({ collapsed, context }: { collapsed: boolean; context: ScopeContextInfo }) {
  if (collapsed) return null

  const row: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
    padding: '8px 10px',
    borderRadius: 12,
    background: 'rgba(255,255,255,0.05)',
    border: '1px solid rgba(255,255,255,0.06)',
  }

  const lbl: React.CSSProperties = {
    color: 'rgba(255,255,255,0.54)',
    fontSize: 10,
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  }

  const val: React.CSSProperties = {
    color: '#fff',
    fontSize: 12,
    fontWeight: 500,
    lineHeight: 1.25,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  }

  return (
    <div style={{ padding: '0 12px 12px' }}>
      <div
        style={{
          borderRadius: 18,
          padding: 12,
          background: 'rgba(255,255,255,0.06)',
          border: '1px solid rgba(255,255,255,0.08)',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        <div style={row}>
          <span style={lbl}>Conta / Empresa</span>
          <span style={val}>{context.accountLabel}</span>
        </div>
        {context.processLabel && (
          <div style={row}>
            <span style={lbl}>Processo Ativo</span>
            <span style={val}>{context.processLabel}</span>
          </div>
        )}
      </div>
    </div>
  )
}

function Topbar({
  collapsed,
  onToggle,
  userName,
  userRole,
  onLogout,
  accent = '#1677ff',
  context,
  configMode,
  onConfigModeChange,
}: {
  collapsed: boolean
  onToggle: () => void
  configMode?: boolean
  onConfigModeChange?: (checked: boolean) => void
  userName?: string
  userRole?: string
  onLogout: () => void
  accent?: string
  context: ScopeContextInfo
}) {
  const navigate = useNavigate()
  const onQuickNavigation = (value: string) => {
    const q = value.trim().toLocaleLowerCase('pt-BR')
    if (!q) return
    if (/tarefas?|pend[eê]ncias?|aprova/.test(q)) navigate('/tasks')
    else if (/documentos?|revis[oõ]es?/.test(q)) navigate('/documents')
    else if (/processos?|fluxos?|bpmn/.test(q)) navigate('/workflows')
    else if (/configura/.test(q) && onConfigModeChange) navigate('/configuration')
    else navigate('/')
  }
  return (
    <Header className="nf-topbar"
      style={{
        background: '#ffffff',
        padding: '0 20px',
        minHeight: 72,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottom: '1px solid #edf0f3',
        position: 'sticky',
        top: 0,
        zIndex: 10,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0, flex: 1 }}>
        <Button
          type="text"
          onClick={onToggle}
          icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
          style={{
            width: 42,
            height: 42,
            borderRadius: 12,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        />
        <div className="nf-topbar-context" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minWidth: 0 }}>
          <Tag color="blue" style={{ borderRadius: 999, marginInlineEnd: 0 }}>
            Conta: {context.accountLabel}
          </Tag>
          {context.processLabel && (
            <Tag color="purple" style={{ borderRadius: 999, marginInlineEnd: 0 }}>
              Processo: {context.processLabel}
            </Tag>
          )}
        </div>
      </div>

      <Space size={12}>
        <Input.Search className="nf-search" allowClear aria-label="Navegar para documentos, tarefas ou processos" placeholder="Ir para uma área..." prefix={<SearchOutlined />} onSearch={onQuickNavigation} />
        {onConfigModeChange && <Space size={6}><Text type="secondary" style={{ fontSize: 12 }}>Configuração</Text><Switch size="small" checked={!!configMode} onChange={onConfigModeChange} /></Space>}
        <Button
          type="text"
          icon={<BellOutlined />}
          title="Minhas tarefas e pendencias"
          onClick={() => navigate('/tasks')}
          style={{
            width: 42,
            height: 42,
            borderRadius: 12,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        />
        <Dropdown
          menu={{
            items: [{ key: 'logout', label: 'Sair', icon: <LogoutOutlined />, onClick: onLogout }],
          }}
          trigger={['click']}
        >
          <div
            style={{
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '8px 10px',
              borderRadius: 14,
              border: '1px solid #edf0f3',
              background: '#fff',
            }}
          >
            <Avatar style={{ background: accent }} icon={<UserOutlined />} />
            <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.1 }}>
              <Text strong style={{ fontSize: 13 }}>
                {userName}
              </Text>
              <Text type="secondary" style={{ fontSize: 11 }}>
                {userRole}
              </Text>
            </div>
          </div>
        </Dropdown>
      </Space>
    </Header>
  )
}

function getTenantSelectedKey(pathname: string) {
  if (pathname === '/') return '/'
  if (pathname.startsWith('/processes/new')) return '/processes/new'
  const proc = pathname.match(/^\/processes\/([\w-]+)/)
  if (proc) return `/processes/${proc[1]}`
  if (pathname.startsWith('/documents')) return '/documents'
  if (pathname.startsWith('/workflows')) return '/workflows'
  if (pathname.startsWith('/tasks')) return '/tasks'
  if (pathname.startsWith('/users')) return '/users'
  if (pathname.startsWith('/metadata')) return '/metadata'
  if (pathname.startsWith('/organization')) return '/organization'
  if (pathname.startsWith('/notifications')) return '/notifications'
  if (pathname.startsWith('/environment-settings')) return '/environment-settings'
  return '/'
}

function getPlatformSelectedKey(pathname: string) {
  if (pathname.startsWith('/platform/admins')) return '/platform/admins'
  return '/platform'
}

function PlatformLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const platformAdmin = useAuthStore((s) => s.platformAdmin)
  const clearAuth = useAuthStore((s) => s.clearAuth)
  const [collapsed, setCollapsed] = useState(false)

  const handleLogout = async () => {
    try {
      await logout()
    } catch {
      /**/
    }
    clearAuth()
    navigate('/login')
  }

  const menuItems = useMemo(
    () => [
      {
        type: 'group' as const,
        label: 'PLATAFORMA',
        children: [
          {
            key: '/platform',
            label: <Link to="/platform">Contas / Empresas</Link>,
            icon: <GlobalOutlined />,
          },
          {
            key: '/platform/admins',
            label: <Link to="/platform/admins">Admins da Plataforma</Link>,
            icon: <SettingOutlined />,
          },
        ],
      },
    ],
    [],
  )

  const context: ScopeContextInfo = {
    accountLabel: 'Gestão central da plataforma',
    processLabel: 'N/A',
  }

  return (
    <Layout style={{ minHeight: '100vh', background: '#f5f7fa' }}>
      <Sider
        width={272}
        collapsedWidth={88}
        collapsed={collapsed}
        trigger={null}
        style={{
          background: 'linear-gradient(180deg,#0f172a 0%,#111827 100%)',
          boxShadow: '6px 0 24px rgba(15,23,42,0.18)',
          overflow: 'hidden',
        }}
      >
        <SidebarBrand
          collapsed={collapsed}
          title="Plataforma"
          subtitle="Administração global"
          tagText="Super Admin"
          accent="#faad14"
        />
        <SidebarScopeCard collapsed={collapsed} context={context} />

        <div style={{ padding: 12 }}>
          <Menu
            theme="dark"
            mode="inline"
            inlineCollapsed={collapsed}
            selectedKeys={[getPlatformSelectedKey(location.pathname)]}
            items={menuItems}
            style={{ background: 'transparent', border: 'none' }}
          />
        </div>

        <div style={{ marginTop: 'auto' }}>
          <SidebarUserCard
            collapsed={collapsed}
            name={platformAdmin?.name}
            role="Administrador da Plataforma"
            accent="#faad14"
          />
        </div>
      </Sider>

      <Layout>
        <Topbar
          collapsed={collapsed}
          onToggle={() => setCollapsed((p) => !p)}
          userName={platformAdmin?.name}
          userRole="Plataforma"
          onLogout={handleLogout}
          accent="#faad14"
          context={context}
        />
        <Content style={{ padding: 24 }}>
          <div
            style={{
              background: '#fff',
              borderRadius: 24,
              padding: 24,
              minHeight: 'calc(100vh - 120px)',
              boxShadow: '0 10px 30px rgba(15,23,42,0.06)',
            }}
          >
            <Suspense fallback={pageLoading}><Routes>
              <Route index element={<TenantsPage />} />
              <Route path="admins" element={<PlatformAdminsPage />} />
              <Route path="tenants/:id/users" element={<TenantUsersPage />} />
            </Routes></Suspense>
          </div>
        </Content>
      </Layout>
    </Layout>
  )
}


function activeProcessItems(ids: string[], processes: any[]) {
  return processes.filter((p) => ids.includes(p.id)).map((p) => ({
    key: `/processes/${p.id}`, icon: <RightOutlined />, label: <Link to={`/processes/${p.id}`}>{p.name}</Link>,
  }))
}

function AppLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const user = useAuthStore((s) => s.user)
  const clearAuth = useAuthStore((s) => s.clearAuth)
  const [collapsed, setCollapsed] = useState(false)
  const isAdmin = isAdminUser(user)
  const adminPaths = ['/users', '/organization', '/notifications', '/metadata', '/environment-settings', '/workflows', '/processes/new']
  const configMode = isAdmin && (location.pathname.startsWith('/configuration') || adminPaths.some((path) => location.pathname === path || location.pathname.startsWith(`${path}/`)) || /^\/processes\/[^/]+$/.test(location.pathname))

  const context = resolveAppContext(user)
  const accountId = resolveAccountId(user)

  const { data: processes = [], isLoading: loadingProcesses } = useQuery<any[]>({
    queryKey: ['sidebar-processes', accountId, configMode],
    queryFn: async () => {
      const { data } = await api.get(configMode ? '/processes' : '/processes/available')
      if (!Array.isArray(data)) return []

      return data
        .map((p: any) => ({ ...p, id: p.id ?? p._id?.toString?.() ?? null }))
        .filter((p: any) => !!p.id && p.id !== 'undefined')
    },
    enabled: !!accountId,
    refetchOnWindowFocus: true,
    staleTime: 0,
  })

  const { data: configuredEnvironments = [] } = useQuery({
    queryKey: ['configuration-environments'],
    queryFn: getConfigEnvironments,
    enabled: isAdmin,
  })
  const { data: environmentProcessLinks = {} } = useQuery<Record<string, string[]>>({
    queryKey: ['configuration-sidebar-links', configuredEnvironments.map((e) => e.id).join(',')],
    queryFn: async () => Object.fromEntries(await Promise.all(configuredEnvironments.map(async (e) => [e.id, await getEnvironmentProcessIds(e.id)] as const))),
    enabled: isAdmin && configuredEnvironments.length > 0,
  })
  const configurationMenuItems: any[] = [
    { type: 'group', label: 'ADMINISTRAÇÃO', children: [
      { key: '/users', icon: <UserOutlined />, label: <Link to="/users">Usuários e permissões</Link> },
      { key: '/organization', icon: <TeamOutlined />, label: <Link to="/organization">Estrutura organizacional</Link> },
    ] },
    { type: 'group', label: 'AMBIENTES', children: [
      ...configuredEnvironments.map((environment) => ({
        key: `env-${environment.id}`, icon: <FolderOpenOutlined />, label: environment.name,
        children: [
          { key: `/configuration?environment=${environment.id}&section=overview`, label: <Link to={`/configuration?environment=${environment.id}&section=overview`}>Visão Geral</Link>, icon: <DashboardOutlined /> },
          { type: 'group', label: 'PROCESSOS', children: activeProcessItems(environmentProcessLinks[environment.id] ?? [], processes) },
          { key: `new-process-${environment.id}`, label: <Link to={`/configuration?environment=${environment.id}&action=new-process`}>+ Novo ou vincular processo</Link>, icon: <PlusOutlined /> },
        ],
      })),
      { key: '/configuration?action=new-environment', icon: <PlusOutlined />, label: <Link to="/configuration?action=new-environment">Novo ambiente</Link> },
    ] },
    { key: '/', icon: <ArrowLeftOutlined />, label: <Link to="/">Voltar à operação</Link> },
  ]
  const activeProcesses = useMemo(
    () => processes.filter((p: any) => p.isActive),
    [processes],
  )

  const handleLogout = async () => {
    try {
      await logout()
    } catch {
      /**/
    }
    clearAuth()
    navigate('/login')
  }


  const menuItems = useMemo(
    () => [
      {
        type: 'group' as const,
        label: 'PRINCIPAL',
        children: [
          { key: '/', label: <Link to="/">Visão geral</Link>, icon: <DashboardOutlined /> },
          { key: '/tasks', label: <Link to="/tasks">Minhas tarefas</Link>, icon: <CheckSquareOutlined /> },
          { key: '/documents', label: <Link to="/documents">Documentos</Link>, icon: <FolderOpenOutlined /> },
        ],
      },
      {
        type: 'group' as const,
        label: 'PROCESSOS',
        children: loadingProcesses
          ? [{ key: '__loading__', label: <Spin size="small" />, disabled: true }]
          : activeProcesses.map((proc: any) => ({
              key: `/documents?processId=${proc.id}`,
              label: <Link to={`/documents?processId=${proc.id}`}>{proc.name}</Link>,
              icon: <RightOutlined />,
            })),
      },
    ],
    [loadingProcesses, activeProcesses],
  )

  return (
    <Layout className="nf-shell" style={{ minHeight: '100vh', background: '#f5f7fa' }}>
      <Sider
        className="nf-sidebar"
        breakpoint="lg"
        onBreakpoint={(broken) => { if (broken) setCollapsed(true) }}
        width={280}
        collapsedWidth={88}
        collapsed={collapsed}
        trigger={null}
        style={{
          background: 'linear-gradient(180deg,#0b1f3a 0%,#102a43 100%)',
          boxShadow: '6px 0 24px rgba(16,42,67,0.14)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <SidebarBrand
          collapsed={collapsed}
          title={context.accountLabel}
          subtitle="Gestão de Documentos"
          tagText={user?.role ?? 'Usuário'}
          accent="#1677ff"
        />
        <SidebarScopeCard collapsed={collapsed} context={context} />

        <div className="nf-menu-scroll" style={{ padding: 12, flex: 1, overflowY: 'auto' }}>
          <Menu
            theme="dark"
            mode="inline"
            inlineCollapsed={collapsed}
            selectedKeys={configMode ? [`${location.pathname}${location.search}`] : [location.pathname === '/documents' && location.search ? `/documents${location.search}` : getTenantSelectedKey(location.pathname)]}
            defaultOpenKeys={configMode ? configuredEnvironments.map((e) => `env-${e.id}`) : undefined}
            items={configMode ? configurationMenuItems : menuItems}
            style={{ background: 'transparent', border: 'none' }}
          />
        </div>

        {!collapsed && (
          <div style={{ paddingInline: 16 }}>
            <Divider style={{ borderColor: 'rgba(255,255,255,0.08)', margin: '4px 0 10px' }} />
          </div>
        )}

        <SidebarUserCard collapsed={collapsed} name={user?.name} role={user?.role} accent="#1677ff" />
      </Sider>

      <Layout>
        <Topbar
          collapsed={collapsed}
          onToggle={() => setCollapsed((p) => !p)}
          userName={user?.name}
          userRole={user?.role}
          onLogout={handleLogout}
          accent="#1677ff"
          context={context}
          configMode={configMode}
          onConfigModeChange={isAdmin ? (checked) => navigate(checked ? '/configuration' : '/') : undefined}
        />

        <Content className="nf-content" style={{ padding: 24 }}>
          <div
            className="nf-page-surface"
            style={{
              background: '#fff',
              borderRadius: 24,
              padding: 24,
              minHeight: 'calc(100vh - 120px)',
              boxShadow: '0 10px 30px rgba(15,23,42,0.06)',
            }}
          >
            <Suspense fallback={pageLoading}><Routes>
              <Route index element={<DashboardPage />} />
              <Route path="configuration" element={<ConfigurationWorkspace />} />
              <Route path="documents" element={<DocumentsPage />} />
              <Route path="documents/new" element={<DocumentNewPage />} />
              <Route path="documents/:id" element={<DocumentDetailPage />} />
              <Route path="workflows" element={isAdmin ? <WorkflowsPage /> : <div>Acesso exclusivo de administradores.</div>} />
              <Route path="workflows/new" element={isAdmin ? <WorkflowNewPage /> : <div>Acesso exclusivo de administradores.</div>} />
              <Route path="workflows/:id" element={isAdmin ? <WorkflowDetailPage /> : <div>Acesso exclusivo de administradores.</div>} />
              <Route path="workflows/:id/studio" element={isAdmin ? <WorkflowStudioPage /> : <div>Acesso exclusivo de administradores.</div>} />
              <Route path="tasks" element={<TasksPage />} />
              <Route path="users" element={isAdmin ? <UsersPage /> : <div>Acesso exclusivo de administradores.</div>} />
              <Route path="metadata" element={isAdmin ? <MetadataPage /> : <div>Acesso exclusivo de administradores.</div>} />
              <Route path="organization" element={isAdmin ? <OrganizationPage /> : <div>Acesso exclusivo de administradores.</div>} />
              <Route path="notifications" element={isAdmin ? <NotificationTemplatesPage /> : <div>Acesso exclusivo de administradores.</div>} />
              <Route path="environment-settings" element={isAdmin ? <EnvironmentSettingsPage /> : <div>Acesso exclusivo de administradores.</div>} />
              <Route path="processes/new" element={isAdmin ? <EnvironmentSettingsPage /> : <div>Acesso exclusivo de administradores.</div>} />
              <Route path="*" element={<Navigate to="/" replace />} />
              <Route path="processes/:id" element={isAdmin ? <ProcessSettingsPage /> : <div>Configuração do processo disponível apenas para administradores.</div>} />
            </Routes></Suspense>
          </div>
        </Content>
      </Layout>
    </Layout>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/platform/*"
        element={
          <ProtectedRoute requirePlatformAdmin>
            <PlatformLayout />
          </ProtectedRoute>
        }
      />
      <Route
        path="/*"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      />
    </Routes>
  )
}