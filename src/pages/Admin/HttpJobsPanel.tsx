import { useQuery } from '@tanstack/react-query'
import { Alert, Button, Card, Space, Table, Tag, Typography } from 'antd'
import { ReloadOutlined } from '@ant-design/icons'
import { api } from '../../api/client'

type AutomationJob = {
  id: string
  document_instance_id: string
  element_id: string
  job_kind: string
  status: string
  attempt_count: number
  max_attempts: number
  available_at: string
  finished_at: string | null
  last_error: string | null
}

export function HttpJobsPanel() {
  const query = useQuery({
    queryKey: ['workflow-http-jobs'],
    queryFn: async () => {
      const response = await api.get<AutomationJob[]>('/workflow-automations/jobs')
      return response.data.filter(job => job.job_kind === 'http')
    },
    refetchOnWindowFocus: false,
  })
  return (
    <Card size="small" title="Execuções HTTP do motor BPMN" extra={<Button icon={<ReloadOutlined />} onClick={() => void query.refetch()} loading={query.isFetching}>Atualizar</Button>} style={{ marginBottom: 20 }}>
      <Alert showIcon type="info" style={{ marginBottom: 16 }} message="Monitor administrativo, somente leitura. Não habilita o worker nem executa integrações." />
      {query.isError && <Alert type="error" showIcon style={{ marginBottom: 12 }} message="Não foi possível consultar os jobs HTTP. Confirme a API, o login e a permissão de administrador." />}
      <Table<AutomationJob>
        rowKey="id"
        loading={query.isLoading}
        dataSource={query.data ?? []}
        size="small"
        pagination={{ pageSize: 8 }}
        scroll={{ x: 850 }}
        locale={{ emptyText: 'Nenhum job HTTP registrado para esta conta.' }}
        columns={[
          { title: 'Documento', dataIndex: 'document_instance_id', ellipsis: true, render: (v: string) => <Typography.Text copyable={{ text: v }}>{v.slice(0, 8)}…</Typography.Text> },
          { title: 'Atividade', dataIndex: 'element_id', ellipsis: true },
          { title: 'Estado', dataIndex: 'status', render: (v: string) => <Tag color={v === 'completed' ? 'green' : v === 'dead' ? 'red' : v === 'retry' ? 'orange' : 'default'}>{v}</Tag> },
          { title: 'Tentativas', render: (_: unknown, job: AutomationJob) => `${job.attempt_count}/${job.max_attempts}` },
          { title: 'Disponível em', dataIndex: 'available_at', render: (v: string) => v ? new Date(v).toLocaleString('pt-BR') : '—' },
          { title: 'Erro', dataIndex: 'last_error', render: (v: string | null) => v ? <Typography.Text type="danger" ellipsis={{ tooltip: v }} style={{ maxWidth: 240 }}>{v}</Typography.Text> : <Space>—</Space> },
        ]}
      />
    </Card>
  )
}
