# vagou-web

Web App do Vagou (aluguel interno de vagas em condomínios): telas do morador,
do síndico e da portaria. É um cliente da `vagou-api` e NÃO implementa regra de
negócio (princípio IX): só exibe, coleta dados e chama a API.

@../vagou-specs/constitution.md

> Este projeto é uma pasta do monorepo do Vagou: o import acima aponta para a pasta
> `vagou-specs`, ao lado desta. Specs de feature: `../vagou-specs/specs/`. Commits e
> push são feitos na raiz do repositório; instalar, testar e rodar, dentro desta pasta.

## Stack

- Node.js 24 LTS, TypeScript (`strict`)
- React + Vite, SPA estática (hospedagem sem servidor próprio, princípio VIII)
- React Router em modo "data" (`createBrowserRouter`, `loader`, `action`)
- CSS puro: variáveis do mock em `src/styles/tokens.css` e CSS Modules por componente.
  Sem Tailwind nem biblioteca de componentes. Fontes pelo `@fontsource` (nada do Google
  Fonts: o IP do morador não vai para terceiros)
- Vitest + Testing Library + jsdom para testes
- Prettier para formatação

## Estrutura

- `src/main.tsx`: fontes, estilos globais e o roteador
- `src/api/`: `schema.d.ts` (tipos **gerados** do contrato; nunca editar à mão),
  `client.ts` (`createApiClient`, `request`, `ApiError`), `session.ts` (sessão) e
  `index.ts` (`session` e o cliente `api` do app, já com o token)
- `src/router.tsx`: `createRoutes()`, a lista de rotas (os testes montam com `createMemoryRouter`)
- `src/styles/`: `tokens.css` (cores, fontes, medidas) e `base.css` (reset e tipografia)
- `src/components/`: componentes base do mock (`Button`, `Card`, `StatusPill`,
  `ChoiceChips`, `UnitTag`, `Kicker`), cada um com o seu `.module.css`
- `src/layouts/`: `PublicLayout` (telas sem login, faixa listrada) e `AppLayout` (com login)
- `src/pages/`: uma tela por arquivo, com o seu `loader`/`action` no mesmo arquivo
  (fábricas que recebem a sessão: `loginAction(session)`)
- `src/lib/forms.ts`: `actionError`, `field`, `safeRedirect`, `tokenFromHash`
- `src/lib/dates.ts`: `formatDateTime`/`formatDate` no fuso do condomínio (padrão
  `America/Sao_Paulo`). Datas só são convertidas na exibição
- `src/lib/me.ts`: `loadMe` (uma chamada a `/v1/me` por navegação), `requireMe`,
  `requireMembership`, `requireManager` (guardas dos loaders) e os tipos `Me`/`MyMembership`
- `src/layouts/CondoLayout.tsx`: área de um condomínio (`/condominios/:cid`), com
  `useCondo()` para as telas filhas e a barra inferior do síndico
- `src/session-context.tsx`: `SessionProvider` e `useSession()` para as telas
- `test/`: espelha `src/`; `test/render.tsx` abre o app numa rota (`renderRoute('/vitrine')`);
  `test/mock-api.ts` simula a API (`mockApi({ 'GET /v1/me': { body } }, { loggedIn: true })`).
  Sem simular, o `fetch` dos testes falha de propósito (nada vai à rede)
- `plans/<nnn>-<feature>/`: `plan.md` e `tasks.md` de cada spec, mesmo número da spec

## Comandos

- `npm run dev`: http://localhost:5173. Chamadas para `/v1/*` vão para a API local em
  http://localhost:3333 **sem reescrever o caminho** (o cookie do refresh tem
  `Path=/v1/auth`). Rodar `vagou-api` junto. Vitrine dos componentes em `/vitrine` (só
  em desenvolvimento)
- `npm test`, `npm run typecheck`, `npm run build`, `npm run format`
- `npm run api:types`: regera `src/api/schema.d.ts` a partir de `../vagou-api/openapi.json`.
  Rodar sempre que o contrato da API mudar (um teste avisa se faltar rota). Usa `npx` com
  `openapi-typescript` e TypeScript 5 fixos, porque o gerador não funciona com o TypeScript
  7 do projeto; precisa de internet na primeira vez

## Convenções

- Mobile-first: toda tela é pensada primeiro para celular (acesso por QR Code)
- Valores monetários chegam da API em centavos; o front só formata para exibição
- Datas chegam em UTC; o front exibe no fuso do condomínio
- Antes de implementar uma feature, conferir o contrato aprovado no plano da `vagou-api`
- Cores, fontes e medidas só pelas variáveis de `tokens.css` (identidade do mock). O
  mock define o visual; as regras do produto vêm das specs
- Imports relativos com extensão (`./Button.tsx`), como na API
- Sessão (`src/api/session.ts`): access token **só em memória** (nunca `localStorage`);
  refresh no cookie da API. 401 → um refresh e repete uma vez. Um refresh por vez na aba e
  entre abas (trava `vagou-refresh` + canal `vagou-session`): reusar um refresh faz a API
  encerrar todas as sessões do usuário
- `loader`s que dependem de login começam com `await session.ready()`: o React Router roda
  os loaders em paralelo, e a sessão é recuperada pelo cookie só uma vez, ao abrir o app
- Formulários com `<Form method="post">` + `action`; erro da API volta por
  `actionError(e)` e a tela mostra `error.message` num `Alert` e `error.fields` nos campos
- Chamadas à API só pelo cliente tipado: `await request(api.GET('/v1/me'))` devolve o
  `data` ou lança `ApiError` (`code`, `message` em português, `status`, `details`). Sem
  conexão → `NETWORK_ERROR`; resposta fora do formato da API → `UNEXPECTED_RESPONSE`
- Testes sem `jest-dom`: as buscas do Testing Library (`getByRole`...) já falham se o
  elemento não existir; para o resto, `expect` do Vitest
