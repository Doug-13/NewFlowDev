import { Alert, Form, Input, Select, Space, Tag, Typography } from 'antd'

/** Campos pertencentes ao mesmo Form da SystemTaskConfigPanel. Sem segredos no navegador. */
export function HttpTaskFields() {
  const form = Form.useFormInstance()
  const method = Form.useWatch('httpMethod', form)
  return (
    <div style={{ padding: '14px 16px', border: '1px solid #d9e3f0', borderRadius: 10, background: '#f8fafc', marginTop: 16 }}>
      <Space style={{ marginBottom: 12 }}>
        <Typography.Text strong>Integração HTTPS</Typography.Text>
        <Tag color="blue">3D / 3E</Tag>
      </Space>
      <Alert type="warning" showIcon style={{ marginBottom: 16 }} message="A URL precisa estar na allowlist do backend. Não insira tokens, senhas ou chaves no formulário." />
      <Form.Item name="httpMethod" label="Método" rules={[{ required: true }]}>
        <Select options={['GET', 'POST', 'PATCH'].map(value => ({ label: value, value }))} />
      </Form.Item>
      <Form.Item name="httpUrl" label="URL HTTPS" rules={[{ required: true, message: 'Informe a URL autorizada.' }]}>
        <Input maxLength={2048} placeholder="https://api.exemplo.com/webhook" />
      </Form.Item>
      <Form.Item name="httpSecretEnv" label="Referência da credencial no servidor (opcional)" extra="O valor da variável nunca é salvo no workflow.">
        <Input maxLength={100} placeholder="NEWFLOW_HTTP_SECRET_ERP" autoComplete="off" />
      </Form.Item>
      {method !== 'GET' && (
        <Form.Item name="httpBodyJson" label="Body JSON estático (opcional)" extra="Nesta etapa não há interpolação de metadados. O backend acrescenta documentId automaticamente.">
          <Input.TextArea rows={5} maxLength={8192} style={{ fontFamily: 'monospace' }} placeholder={'{"origem":"newflow"}'} />
        </Form.Item>
      )}
      <Alert type="info" showIcon message="Salvar a tarefa não executa a requisição. O worker e a integração HTTP só funcionam quando habilitados no backend." />
    </div>
  )
}
