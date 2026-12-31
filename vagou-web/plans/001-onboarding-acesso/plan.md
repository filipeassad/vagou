# Plano 001 (web): Onboarding e controle de acesso

> Spec: `../vagou-specs/specs/001-onboarding-acesso/spec.md`
> Contrato: `../vagou-api/openapi.json` (resumo na seção 4 de `../vagou-api/plans/001-onboarding-acesso/plan.md`)
> Status: **aprovado** (2026-11-23)

## 1. Resumo

Telas da spec 001 no Web App: cadastro pelo QR Code, aceite de convite, login e
recuperação de senha, tela de espera e correção do cadastro, gestão de moradores,
convites e condomínio pelo síndico, tela do admin e entrada da portaria. O web só
exibe, coleta e chama a API (princípio IX): toda regra (aprovação, regra de inquilinos,
validade de convite, bloqueio de login) é da API, e o web mostra o que ela responde.

**Base visual:** o mock de apresentação ao síndico (`slides.html`). Dele vêm a paleta,
as fontes, a etiqueta de vaga (`G2 · 47`), os cards, as pílulas de situação, os chips
e o layout de celular. O **conteúdo** do mock não vale onde contradiz as specs (planilha
importada pela plataforma, Asaas, portaria fora do MVP): as specs prevalecem.

## 2. Decisões técnicas

| #   | Decisão                                                                                                                                                                                                                                                                                                                                                  | Atende                                 |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| W1  | **React Router (v8), modo "data"** (`createBrowserRouter` com `loader` e `action`). Carregamento, envio de formulário e recarga depois de uma ação sem biblioteca extra de cache                                                                                                                                                                         | Menos peças (princípio VIII)           |
| W2  | **Cliente tipado pelo contrato:** `openapi-typescript` gera `src/api/schema.d.ts` a partir de `../vagou-api/openapi.json` (`npm run api:types`), e `openapi-fetch` faz as chamadas. Mudança no contrato quebra o `typecheck` do web, não a tela em produção. O gerador roda por `npx` com TypeScript 5 fixo (não funciona com o TypeScript 7 do projeto) | Princípio IX (contrato versionado)     |
| W3  | **Sessão:** access token só em memória (nunca `localStorage`); refresh no cookie `HttpOnly` da API (D6 da API). Ao abrir o app, `POST /v1/auth/refresh` sem corpo restaura a sessão. Resposta 401 → um refresh e repete a chamada uma vez; falhou → tela de login                                                                                        | Req. 20; princípio VI                  |
| W4  | **Um refresh por vez, entre abas também.** A API rotaciona o refresh e, se o mesmo for usado duas vezes, encerra todas as sessões. Chamadas simultâneas esperam o mesmo refresh, e as abas se revezam com a Web Locks API (`navigator.locks`)                                                                                                            | Req. 20 (não derrubar o morador à toa) |
| W5  | **Estilo:** CSS puro com as variáveis do mock (`src/styles/tokens.css`) e CSS Modules por componente. Sem Tailwind nem biblioteca de componentes                                                                                                                                                                                                         | Menos peças                            |
| W6  | **Fontes do mock servidas pelo próprio app** (`@fontsource`: Bricolage Grotesque, Inter, JetBrains Mono), não pelo Google Fonts: o IP do morador não vai para terceiros e a tela não depende de outro servidor                                                                                                                                           | Princípio VI                           |
| W7  | **Token de convite e de senha no fragmento** (`#token=`): a tela lê o fragmento, apaga da barra de endereço (`history.replaceState`) e manda o token no corpo da API. Some do histórico e de prints da tela                                                                                                                                              | Princípio VI                           |
| W8  | **Erros:** a `message` da API (já em português) aparece para o usuário. Telas próprias só por `code` (lista na seção 5). Validação no formulário (HTML: `required`, `type=email`, `minlength`, `pattern` iguais aos da API) só para retorno rápido: quem decide é a API                                                                                  | Princípio IX                           |
| W9  | **QR Code gerado no navegador** (biblioteca `qrcode`, SVG) a partir de `<origem do web>/c/<public_code>`, numa página de cartaz para imprimir. Depende do `public_code` em `GET /v1/me` (seção 6)                                                                                                                                                        | Req. 6                                 |
| W10 | **Datas** chegam em UTC e são exibidas no fuso do condomínio (`Intl.DateTimeFormat` com `timeZone` do vínculo)                                                                                                                                                                                                                                           | Restrições técnicas                    |
| W11 | **Testes:** Vitest + Testing Library + jsdom. A API é simulada por um `fetch` falso com as respostas do contrato (sem MSW). Sessão (W3, W4) com testes de unidade                                                                                                                                                                                        | Fluxo de desenvolvimento               |
| W12 | **Mobile-first:** cada tela desenhada para 360 px de largura primeiro; alvos de toque de 44 px; campos com `label`, `autocomplete` e `inputmode` certos (e-mail, telefone, senha nova)                                                                                                                                                                   | Restrições técnicas                    |
| W13 | **Proxy de desenvolvimento:** o Vite encaminha `/v1` para a API **sem reescrever o caminho**, para o cookie do refresh (`Path=/v1/auth`) chegar à API. Em produção, web e API na mesma origem, com a API em `/v1` (hospedagem a definir)                                                                                                                 | Req. 20; resposta ao item 4 da API     |

## 3. Telas e rotas do web

Caminhos em português (o morador vê na barra de endereço). Os marcados com **(link)**
aparecem em e-mails e respostas da API e não podem mudar sem avisar a API.

### Públicas

| Caminho                              | Tela                                                                                                                                                                                                                                                      | API                                                                          | Req.      |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | --------- |
| `/c/:code` **(QR Code)**             | Cadastro pelo QR Code: nome do condomínio; nome, e-mail, telefone, senha, bloco, unidade (só as do condomínio), proprietário/inquilino. Depois do cadastro, entra e vai para a espera. E-mail já cadastrado → "Já tem conta? Entrar" e conclui pela conta | `GET /v1/public/condominiums/:code`, `.../signup`, `POST /v1/me/memberships` | 6–9, 23   |
| `/convite#token=` **(link)**         | Convite: mostra condomínio, bloco e unidade; cria a conta (nome, e-mail, telefone, senha) ou "Já tenho conta". Usado, vencido ou revogado → tela "Peça um novo convite ao síndico"                                                                        | `POST /v1/public/invites/lookup`, `.../accept`, `POST /v1/me/invites/accept` | 10, 12–14 |
| `/entrar` **(link)**                 | Login por e-mail e senha. Bloqueio (`LOGIN_BLOCKED`) com a mensagem da API                                                                                                                                                                                | `POST /v1/auth/login`                                                        | 20, 22    |
| `/esqueci-senha`                     | Pede o e-mail; resposta sempre igual ("se houver conta, enviamos um link"), com aviso de esperar um minuto antes de pedir de novo                                                                                                                         | `POST /v1/auth/forgot-password`                                              | 21        |
| `/redefinir-senha#token=` **(link)** | Senha nova                                                                                                                                                                                                                                                | `POST /v1/auth/reset-password`                                               | 21        |
| `/definir-senha#token=` **(link)**   | A mesma tela, com o texto de primeiro acesso do síndico                                                                                                                                                                                                   | `POST /v1/auth/reset-password`                                               | 1         |

### Com login

| Caminho                                  | Tela                                                                                                                                                                                                                                                 | Quem                       | Req.               |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- | ------------------ |
| `/`                                      | Decide pelo `GET /v1/me`: um condomínio → vai para ele; vários → escolhe; nenhum → "Você não tem vínculo ativo" (com o QR Code ou convite como saída)                                                                                                | Todos                      | 15, 26             |
| `/condominios/:cid`                      | Pela situação do vínculo: **pendente** → "Aguardando aprovação do síndico"; **recusado** → motivo + corrigir unidade/vínculo e reenviar; **aprovado** → início do condomínio (vagas chegam na spec 002); **portaria** → entrada do painel (spec 005) | Morador, síndico, portaria | 15, 18             |
| `/condominios/:cid/moradores` **(link)** | Abas Pendentes / Aprovados / Recusados. Aprovar (com "pode anunciar"), recusar (motivo), mudar "pode anunciar", remover (com confirmação), passar o papel de síndico                                                                                 | Síndico                    | 5, 15–19, 24       |
| `/condominios/:cid/convites`             | Gerar convite (unidade, proprietário/inquilino, pode anunciar) e entregar: copiar link, abrir o WhatsApp do síndico com a mensagem pronta (`wa.me/?text=`), pedir envio por e-mail. Lista com situação e revogar                                     | Síndico                    | 10, 11, 13, 14, 17 |
| `/condominios/:cid/condominio`           | Nome, endereço, inquilinos podem anunciar, validade do convite; blocos e unidades                                                                                                                                                                    | Síndico                    | 2, 3, 13           |
| `/condominios/:cid/portaria`             | E-mail e senha do acesso da portaria                                                                                                                                                                                                                 | Síndico                    | 4                  |
| `/condominios/:cid/qr-code`              | Cartaz para imprimir com o QR Code do condomínio                                                                                                                                                                                                     | Síndico                    | 6                  |
| `/admin`                                 | Condomínios: lista, cadastrar condomínio + síndico, trocar o síndico (por e-mail)                                                                                                                                                                    | Admin                      | 1, 5               |

Navegação do síndico: barra inferior no celular (Início, Moradores, Convites, Condomínio).
O síndico também é morador: a mesma área, com as abas de gestão a mais. A portaria só
vê a própria entrada e o botão de sair.

## 4. Componentes a partir do mock

| Componente       | No mock                                                                               | Uso na 001                                                                           |
| ---------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Tokens           | `:root` (`--ink`, `--accent` amarelo, `--bg`, `--ok`, `--warn`, `--danger`, `--info`) | Todas as telas                                                                       |
| `UnitTag`        | `.spot` (fundo escuro, texto amarelo, mono)                                           | "Bl. 2 · 101" em listas de moradores e convites (o `G2 · 47` das vagas entra na 002) |
| `Card`           | `.card` (branco, borda clara, raio 18)                                                | Itens de lista, formulários                                                          |
| `StatusPill`     | `.pill` `p-ok`/`p-warn`/`p-danger`/`p-info`                                           | Aprovado, Pendente, Recusado, Convite usado/vencido/revogado                         |
| `ChoiceChips`    | `.chip` / `.chip.sel`                                                                 | Proprietário/inquilino, filtros das abas                                             |
| `Button`         | `.btn` (escuro, largura total no celular)                                             | Ação principal de cada tela                                                          |
| `Kicker` e faixa | `.kick` (traço amarelo) e `.stripe` (listras amarelo/escuro)                          | Título de seção; faixa no topo das telas públicas                                    |
| Tela de sucesso  | Telas "Vaga garantida!" / "Sua vaga está no ar!"                                      | Cadastro enviado, convite aceito, senha definida                                     |

## 5. Erros com tela ou tratamento próprio

Qualquer outro erro mostra a `message` da API num aviso no topo do formulário.

| `code`                                                                | Onde                        | Tratamento                                                           |
| --------------------------------------------------------------------- | --------------------------- | -------------------------------------------------------------------- |
| `INVITE_USED`, `INVITE_EXPIRED`, `INVITE_REVOKED`, `INVITE_NOT_FOUND` | `/convite`                  | Tela final com a mensagem e "Peça um novo convite ao síndico"        |
| `EMAIL_ALREADY_REGISTERED`                                            | QR Code, convite            | Oferece entrar e concluir com a conta existente                      |
| `ALREADY_MEMBER`                                                      | QR Code, convite            | Leva para `/condominios/:cid`                                        |
| `LOGIN_BLOCKED`                                                       | Login                       | Mensagem da API; botão desabilitado por alguns segundos              |
| `INVALID_RESET_TOKEN`                                                 | Senha nova                  | Link para `/esqueci-senha`                                           |
| `MEMBERSHIP_PENDING`, `MEMBERSHIP_REJECTED`                           | Qualquer rota do condomínio | Volta para `/condominios/:cid` (espera ou correção)                  |
| `CONDOMINIUM_NOT_FOUND` (404)                                         | Qualquer rota do condomínio | Volta para `/` (vínculo removido ou condomínio alheio, req. 24 e 26) |
| `TENANTS_CANNOT_LIST_SPOTS`                                           | Aprovar, convites           | Desmarca "pode anunciar" e explica a regra do condomínio             |
| `INVITE_SEND_FAILED`, `CHANNEL_UNAVAILABLE`                           | Enviar convite              | Mensagem da API; o link para copiar/WhatsApp continua na tela        |
| `CANNOT_REMOVE_MANAGER`                                               | Remover                     | Mensagem da API com atalho para passar o papel                       |
| 401 depois do refresh                                                 | Qualquer                    | Tela de login, voltando para onde estava depois de entrar            |

## 6. Pedidos de mudança no contrato da API

1. **`public_code` no condomínio de cada vínculo em `GET /v1/me`.** **Aprovado**
   (2026-11-23; T24 da API). Sem ele, (a) o
   síndico não tem de onde tirar o link do QR Code (req. 6; hoje só a resposta do admin
   traz o código) e (b) o morador recusado não consegue listar as unidades para corrigir
   o cadastro (req. 18): `GET .../blocks` é só do síndico e a rota pública pede o código.
   Com o código, a correção usa `GET /v1/public/condominiums/:code`. Não é segredo: é o
   que está impresso no elevador. Mudança compatível (campo novo).
2. **Item 10 da API (síndico sem unidade):** **decidido, opção (b)** (2026-11-23; T23 da
   API). O web ganha o campo "Minha unidade" na tela do síndico, pelo mesmo
   `PATCH .../memberships/me` (T13 do web).

## 7. Conferência da constituição

| Princípio             | Como é atendido                                                                                                                                                              |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| I. Condomínio fechado | Toda tela de condomínio usa o `:cid` da URL e a API confere o vínculo; 404 volta para `/`. O web não filtra nada sozinho                                                     |
| II. Dinheiro          | Não se aplica                                                                                                                                                                |
| III. Webhook          | Não se aplica                                                                                                                                                                |
| IV. Sem sobreposição  | Não se aplica                                                                                                                                                                |
| V. Passe              | Não se aplica (a portaria só ganha a entrada; o painel é da spec 005)                                                                                                        |
| VI. Dados pessoais    | Access token só em memória; refresh em cookie `HttpOnly`; tokens dos links saem da URL (W7); fontes sem terceiros (W6); nada de CPF; sem dados pessoais em logs do navegador |
| VII. Regras com teste | Regras de dinheiro e agenda não estão nesta feature. A sessão (W3, W4) tem teste por ser o que mais derruba usuário                                                          |
| VIII. US$ 20/mês      | SPA estática; poucas dependências (React Router, openapi-fetch, qrcode, fontes); nenhum serviço novo                                                                         |
| IX. API é o produto   | Nenhuma regra só no web; tipos gerados do contrato; mudanças pedidas na seção 6, compatíveis                                                                                 |

## 8. Riscos e pendências

- **Hospedagem** não definida: o W13 pressupõe web e API na mesma origem (cookie
  `SameSite=Strict`). Se ficarem em domínios diferentes, o D6 da API muda.
- **Mudanças no contrato** (seção 6): já feitas na API (T23 e T24). Rodar
  `npm run api:types` depois de puxar a API.
- **Remover unidade com moradores, pré-visualização do cartaz em várias impressoras:**
  conferir na validação.

## 9. Perguntas para revisão

1. ~~Caminhos das telas (seção 3), principalmente `/c/:code` para o QR Code?~~
   Respondida: de acordo (seção 10).
2. ~~Navegação do síndico em barra inferior com quatro abas?~~ Respondida: de acordo
   (seção 10).

## 10. Decisões da revisão

- **Caminhos das telas:** os da seção 3, com `/c/:code` para o QR Code (2026-11-23).
- **Navegação do síndico:** barra inferior com quatro abas (Início, Moradores,
  Convites, Condomínio) (2026-11-23).
