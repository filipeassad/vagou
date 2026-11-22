# Discovery: sessão do usuário com JWT

> **Status:** em andamento | **Relacionado a:** spec 001 (req. 8 e 11),
> [login-e-cadastro.md](login-e-cadastro.md) | **Princípios afetados:** I
> (isolamento), VI (dados pessoais), VIII (custo), IX (API para web e mobile)
> **Última atualização:** 2026-11-22

## 1. Pergunta que este discovery responde

Depois que o morador entra com e-mail e senha (ver [login-e-cadastro.md](login-e-cadastro.md)),
como ele **continua logado** por semanas sem digitar a senha de novo, de forma
segura, funcionando no web e num futuro app mobile, e permitindo que o síndico
**tire o acesso na hora** ao remover um morador?

## 2. Conceitos rápidos

- **JWT (JSON Web Token):** um texto assinado pela API com dados (claims) como
  "usuário 123, expira às 15h". A API confere a assinatura sem consultar o banco.
  Vantagem: rápido e sem estado. Desvantagem: **não dá para "desligar" um JWT antes
  de ele expirar** sem voltar a consultar algo no servidor.
- **Token opaco:** um valor aleatório sem significado; a API procura no banco a
  sessão correspondente. Fácil de revogar, mas toda requisição consulta o banco.
- **Access token:** token de vida curta, enviado em toda requisição.
- **Refresh token:** token de vida longa, usado só para pedir um novo access token.
  É ele que mantém o usuário logado por semanas.

## 3. O requisito que mais pesa: revogação

A spec 001 diz: _"QUANDO o síndico remover um morador, o morador DEVE perder o
acesso imediatamente"_. Com JWT puro, um token emitido continua válido até
expirar. Por isso as opções abaixo se diferenciam principalmente em **como revogar**.

## 4. Opções

| Opção | Como funciona | Revogação | Prós | Contras |
| --- | --- | --- | --- | --- |
| **A. JWT de vida longa** (ex.: 90 dias) | Um token só | Impossível sem lista de bloqueio | Simples | Viola req. 8; token vazado vale por meses. **Descartada** |
| **B. Access JWT curto + refresh token opaco** (padrão do mercado) | Access JWT de 15 min; refresh token aleatório de 90 dias guardado (hash) no banco, trocado a cada uso (rotação) | Apaga o refresh no banco: acesso cai em até 15 min | Padrão conhecido; poucas consultas ao banco | Até 15 min de "acesso fantasma" depois da remoção |
| **C. Opção B + checagem do vínculo em cada requisição** | Igual a B, mas toda rota confere se o vínculo do usuário com o condomínio ainda está ativo | Imediata | Atende req. 8 literalmente. A consulta já seria feita de qualquer forma para aplicar o princípio I (filtrar por condomínio e perfil) | Uma consulta ao banco por requisição (barata com índice) |
| **D. Só token opaco (sessão no banco)** | Sem JWT; cada requisição busca a sessão | Imediata | O mais simples de entender e de revogar | Consulta por requisição (mesma de C); nenhuma vantagem do JWT |

**Observação honesta:** como o princípio I já obriga a API a consultar o vínculo
do usuário em quase toda requisição, a vantagem principal do JWT (não consultar o
banco) diminui. As opções **C** e **D** ficam muito parecidas na prática. C
mantém a porta aberta para serviços futuros validarem o token sem acessar o banco.

## 5. O que vai dentro do JWT (claims)

Manter o mínimo (princípio VI). O JWT **não é criptografado**, só assinado:
qualquer pessoa com o token consegue ler o conteúdo.

| Claim | Exemplo | Observação |
| --- | --- | --- |
| `sub` | id do usuário | Obrigatório |
| `sid` | id da sessão (do refresh token) | Permite derrubar uma sessão específica |
| `exp` / `iat` | expiração / emissão | 15 min de vida |
| `cid` | id do condomínio ativo | Se o usuário puder ter mais de um condomínio, o token indica qual está em uso |
| ~~e-mail, telefone, CPF, unidade~~ | — | **Nunca** no token |
| ~~perfil (síndico/portaria)~~ | — | Preferir consultar no banco (opção C): se o perfil mudar, vale na hora |

## 6. Onde o cliente guarda os tokens

| Cliente | Access token | Refresh token | Observações |
| --- | --- | --- | --- |
| **Web (SPA)** | Memória (variável JS) | Cookie `HttpOnly`, `Secure`, `SameSite=Strict`, restrito à rota de refresh | `localStorage` fica exposto a scripts injetados (XSS). O cookie é usado **só** na rota de refresh |
| **Mobile (futuro)** | Memória | Armazenamento seguro do sistema (Keychain / Keystore) | Recebe o refresh no corpo da resposta |
| **Portaria** | Igual ao web | Igual ao web, com sessão mais curta ou presa ao dispositivo | Computador compartilhado: ver perguntas em aberto |

**Conflito com o princípio IX a resolver:** o `CLAUDE.md` da `vagou-api` diz
"autenticação por token no header, não por sessão de navegador". O modelo acima
mantém isso para **todas as requisições** (access token no header `Authorization`)
e usa cookie **apenas** para guardar o refresh token no web. Proposta: a rota de
refresh aceita o refresh token pelo cookie (web) **ou** pelo corpo (mobile). Se
aprovado, ajustar o `CLAUDE.md` da API.

Detalhe técnico que isso traz: web e API em domínios diferentes precisam de
configuração de CORS com credenciais, ou do web servir a API sob o mesmo domínio
(ex.: `app.vagou.com.br/api`). Ligado à decisão de hospedagem.

## 7. Ciclo de vida da sessão

```
login (senha OK) ───► cria sessão no banco (refresh hash, dispositivo, expira em 90 dias)
                      devolve access JWT (15 min) + refresh token

requisição normal ──► Authorization: Bearer <access JWT>
                      API valida assinatura + confere vínculo ativo (opção C)

access expirou ─────► POST /v1/auth/refresh com o refresh token
                      API troca por um NOVO refresh (rotação) + novo access
                      validade de 90 dias recomeça (sessão "deslizante")

refresh reutilizado ► sinal de roubo: derruba TODAS as sessões do usuário

logout ─────────────► apaga a sessão atual
troca de senha ─────► apaga todas as sessões do usuário (exceto, opcionalmente, a atual)
síndico remove ─────► apaga todas as sessões do usuário naquele condomínio
```

## 8. Segurança e decisões técnicas

- **Algoritmo de assinatura:** com uma API só emitindo e validando, HS256 (chave
  secreta compartilhada) é suficiente. Se outro serviço precisar validar tokens no
  futuro, migrar para EdDSA/ES256 (chave pública/privada). Registrar a escolha no plano
- **Chave de assinatura** em variável de ambiente; prever **troca de chave** (`kid`
  no cabeçalho do token) sem derrubar todos os usuários
- **Refresh token:** aleatório de 32 bytes ou mais; guardar só o hash no banco
- **Rotação com detecção de reuso**, como descrito na seção 7
- **Listar e encerrar sessões:** o usuário vê seus dispositivos logados e pode sair de todos
- **Tokens nunca em log, URL ou mensagem de erro** (princípio VI)
- **Bibliotecas candidatas para a `vagou-api`:** `@fastify/jwt` (plugin oficial do
  Fastify) ou `jose` (padrão, sem dependências). Justificar no plano (princípio VIII)
- **Custo:** zero. Tudo roda na API e no Postgres

## 9. Recomendação inicial (para discutir)

1. **Opção C:** access JWT de 15 min + refresh token opaco de 90 dias com rotação,
   e checagem do vínculo em cada requisição (que o princípio I já exige).
2. Claims mínimas: `sub`, `sid`, `cid`, `exp`, `iat`. Sem dados pessoais nem perfil.
3. Web: access em memória, refresh em cookie `HttpOnly` restrito à rota de refresh.
   Mobile: refresh no armazenamento seguro do aparelho.
4. Sessão deslizante de 90 dias: o morador usa o app de vez em quando e não
   deveria precisar lembrar a senha a cada acesso.
5. Atualizar o `CLAUDE.md` da `vagou-api` com a exceção do cookie de refresh.

## 10. Perguntas em aberto

- 90 dias de sessão é aceitável? Para o síndico (que aprova moradores) e a
  portaria, a sessão deveria ser mais curta?
- A portaria usa um computador fixo compartilhado entre turnos? Se sim, a sessão
  fica presa ao dispositivo (e não a uma pessoa)?
- Um usuário pode pertencer a mais de um condomínio (spec 001, caso de borda)? Se
  sim, como ele troca de condomínio no app (novo token com outro `cid`)?
- Quantos dispositivos logados ao mesmo tempo por usuário? Sem limite?
- Ao remover um morador, só as sessões daquele condomínio caem, ou todas?
- Ações sensíveis (alterar chave Pix, spec 003) devem pedir confirmação mesmo
  com sessão ativa (ex.: digitar a senha de novo)?

## 11. Próximos passos

- [ ] Responder as perguntas da seção 10
- [ ] Confirmar a opção (C ou D) e registrar no requisito 11 da spec 001
- [ ] Decidir hospedagem/domínio de web e API (afeta cookie e CORS, seção 6)
- [ ] Ajustar o `CLAUDE.md` da `vagou-api` sobre o cookie de refresh
- [ ] No `plan.md` da 001 na `vagou-api`: tabela de sessões, rotas
      `/v1/auth/*`, biblioteca escolhida e testes de rotação/reuso/revogação

## Referências

- [RFC 7519 — JSON Web Token](https://datatracker.ietf.org/doc/html/rfc7519)
- [RFC 9700 — OAuth 2.0 Security Best Current Practice](https://datatracker.ietf.org/doc/html/rfc9700)
  (rotação de refresh token e detecção de reuso)
- [OWASP — JSON Web Token Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html)
- [OWASP — Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- [@fastify/jwt](https://github.com/fastify/fastify-jwt) e [jose](https://github.com/panva/jose)
