# vagou-web

Web App do Vagou (moradores, síndico e portaria). Cliente da `vagou-api`.

## Pré-requisitos

- Node.js 24 LTS
- `vagou-api` rodando em http://localhost:3333 para desenvolvimento
- Repositório `vagou-specs` clonado ao lado deste (constituição e specs):

```
Vagou/
├── vagou-specs/
├── vagou-api/
└── vagou-web/   ← este
```

## Rodando

```bash
npm install
npm run dev      # http://localhost:5173 (chamadas /v1/* vão para a API local)
npm test
```
