import { useState } from 'react'
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query'
import { Alert, Button, Card, Select, Space, Spin, Typography, message } from 'antd'
import { getConfigEnvironments, getEnvironmentProcessIds, getConfigResources, attachEnvironmentProcess } from '../../api/configuration'

async function loadLinks(processId: string) {
  const environments = await getConfigEnvironments()
  const links = await Promise.all(environments.map(async env => ({ env, ids: await getEnvironmentProcessIds(env.id) })))
  const matches = links.filter(item => item.ids.includes(processId))
  if (matches.length > 1) throw new Error('Multiple environments linked to process.')
  return { environments, linked: matches[0]?.env ?? null }
}

export function ProcessConfigurationLink({ accountId, processId }: { accountId: string; processId: string }) {
  const qc = useQueryClient()
  const [selection, setSelection] = useState<{ processId: string; environmentId: string } | null>(null)
  const selected = selection?.processId === processId ? selection.environmentId : undefined
  const links = useQuery({ queryKey: ['process-central-link', accountId, processId], queryFn: () => loadLinks(processId), enabled: !!accountId && !!processId, retry: false, staleTime: 0 })
  const linked = links.data?.linked
  const environmentId = linked?.id ?? ''
  const resources = useQuery({ queryKey: ['configuration-process-settings', environmentId], queryFn: () => getConfigResources(environmentId, 'process-settings'), enabled: !!environmentId, retry: false, staleTime: 0 })
  const code = `PROC_${processId.replace(/-/g, '').toUpperCase()}`
  const configuration = resources.data?.find(r => r.code === code && r.isActive)
  const ids = configuration?.content.metadataDefinitionIds
  const attach = useMutation({
    mutationFn: async (id: string) => {
      const current = await loadLinks(processId)
      if (current.linked) throw new Error('Processo ja vinculado. Atualize a tela.')
      if (!current.environments.some(e => e.id === id && e.isActive)) throw new Error('Ambiente indisponivel.')
      await attachEnvironmentProcess(id, processId)
    },
    onSuccess: async () => {
      await qc.invalidateQueries()
      setSelection(null)
      message.success('Processo vinculado ao ambiente.')
    },
    onError: () => { message.error('Nao foi possivel vincular o processo. Verifique as permissoes.'); void links.refetch() },
  })
  return <Card title="Vinculacao de configuracoes">
    <Space direction="vertical" size={12} style={{ width: '100%' }}>
      {!accountId || links.isPending ? <Spin /> : links.isError ? <Alert type="error" showIcon message="Nao foi possivel consultar os ambientes." action={<Button onClick={() => void links.refetch()}>Tentar novamente</Button>} /> : linked ? <>
        <Typography.Text strong>Ambiente: {linked.name} ({linked.code})</Typography.Text>
        {resources.isPending ? <Spin /> : resources.isError ? <Alert type="error" showIcon message="Nao foi possivel consultar a configuracao central." action={<Button onClick={() => void resources.refetch()}>Tentar novamente</Button>} /> : configuration ? <>
          <Typography.Text>Configuracao do processo: {configuration.name}</Typography.Text>
          <Alert type={Array.isArray(ids) ? 'success' : 'warning'} showIcon message={Array.isArray(ids) ? `${ids.length} metadados autorizados na Central de Configuracoes.` : 'Configuracao antiga sem lista explicita de metadados.'} />
          <Typography.Text type="secondary">Edite os metadados, revisoes, criacao e codificacao em Central de Configuracoes &gt; Config. Processos.</Typography.Text>
        </> : <Alert type="warning" showIcon message="Ambiente vinculado, mas sem configuracao especifica ativa. Salve a configuracao deste processo na Central de Configuracoes." />}
        <Typography.Text type="secondary">A troca de ambiente requer migracao das configuracoes existentes.</Typography.Text>
      </> : <>
        <Alert type="warning" showIcon message="Processo sem ambiente vinculado." />
        <Select style={{ width: '100%' }} placeholder="Selecione um ambiente" value={selected} onChange={id => setSelection({ processId, environmentId: id })} options={(links.data?.environments ?? []).filter(e => e.isActive).map(e => ({ value: e.id, label: `${e.name} (${e.code})` }))} disabled={attach.isPending || links.isFetching} />
        <Button htmlType="button" type="primary" disabled={!selected || links.isFetching} loading={attach.isPending} onClick={() => { if (selected) attach.mutate(selected) }}>Vincular ambiente</Button>
      </>}
    </Space>
  </Card>
}