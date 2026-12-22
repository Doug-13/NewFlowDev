# NewFlow Web

Interface React + Vite do NewFlow. Precisa da API do repositório `NewFlowBack`.

## Desenvolvimento

Requer Node 22 ou mais recente.

```bash
npm ci
npm run dev
```

Sem configuração, as chamadas vão para `/api` e o Vite as encaminha para `http://localhost:3000`.

## Produção

`VITE_API_URL` é lida durante o build, não na execução:

```bash
docker build --build-arg VITE_API_URL=https://api.seudominio.com.br/api -t newflow-web .
```

Sem a variável, a interface chama `/api` no próprio domínio, e o proxy na frente dela precisa
encaminhar `/api` para o backend. Inclua o endereço da interface em `CORS_ORIGIN` no backend.
