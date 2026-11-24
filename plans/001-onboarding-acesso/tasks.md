# Tarefas 001 (web): Onboarding e controle de acesso

> Plano: `plan.md`. Uma tarefa por vez; cada uma termina com testes, typecheck, build
> e formatação passando, e uma nota "Feito em" com o que vale revisar.

## Base

- [x] **T1. Fundação visual e roteamento** (W1, W5, W6, W12, W13)
      Proxy `/v1` sem reescrever; React Router; `tokens.css` com a paleta do mock; fontes
      `@fontsource`; layout público (faixa listrada) e layout logado; componentes `Button`,
      `Card`, `StatusPill`, `ChoiceChips`, `UnitTag`, `Kicker`; Testing Library + jsdom.
      _Verificação:_ teste renderiza uma tela com os componentes; `npm run build` ok; a
      página abre em 360 px sem rolagem horizontal.
      _Feito em 2026-11-23:_ proxy `/v1` sem reescrita, conferido de ponta a ponta (login e
      refresh só com o cookie pelo endereço do web → 200). Seis componentes com a vitrine
      `/vitrine` (só em desenvolvimento). Medido no Chrome sem janela a 360 px: sem rolagem
      horizontal em `/`, `/vitrine` e página de não encontrado; fontes carregadas do próprio
      app. 8 testes. Sem `jest-dom` (a versão atual exige Vitest 5).

- [x] **T2. Cliente da API tipado** (W2, W8)
      `npm run api:types` gera `src/api/schema.d.ts` do `openapi.json` da API; cliente
      `openapi-fetch`; erro padrão `{ error: { code, message } }` virando um tipo único.
      _Verificação:_ teste com `fetch` falso: sucesso tipado; erro devolve `code` e `message`.
      _Feito em 2026-11-23:_ `openapi-typescript` roda por `npx` com TypeScript 5.9.3 fixo (o
      TypeScript 7 não tem a API em JavaScript que o gerador usa); o `schema.d.ts` gerado fica
      no repositório. `request()` lança `ApiError`; sem conexão → `NETWORK_ERROR`; resposta
      fora do formato → `UNEXPECTED_RESPONSE`. Teste avisa se faltar rota do contrato nos
      tipos. Mutação ok (tirar `public_code` do contrato quebra o typecheck).

- [x] **T3. Sessão** (W3, W4)
      Access token em memória; restaurar sessão com refresh ao abrir; 401 → um refresh e
      repete; chamadas simultâneas esperam o mesmo refresh; trava entre abas; logout.
      _Verificação:_ testes: três chamadas com 401 ao mesmo tempo fazem **um** refresh;
      refresh falho leva ao login; o token nunca vai para `localStorage`.
      _Feito em 2026-11-23:_ `src/api/session.ts` (`login`, `logout`, `restore`, `subscribe`).
      O token novo vai às outras abas pelo `BroadcastChannel`: a aba que esperava a trava
      vê que o token mudou e não renova de novo. Sem a Web Locks API (navegador antigo),
      vale só o "um por vez" dentro da aba. Mutação ok (um refresh por aba; checagem do
      token dentro da trava).

## Acesso

- [x] **T4. Login e senha** (req. 1, 20–22)
      `/entrar`, `/esqueci-senha`, `/redefinir-senha`, `/definir-senha`; token lido do
      fragmento e apagado da URL (W7); `LOGIN_BLOCKED`; volta para a página pedida.
      _Verificação:_ testes: login ok; bloqueio mostra a mensagem; o token some da barra
      de endereço; `INVALID_RESET_TOKEN` oferece pedir outro link.
      _Feito em 2026-11-23:_ quatro telas; `?voltar=` só aceita caminho do próprio app
      (`//site` → `/`). Bloqueio pausa o botão por 5 s. A sessão ganhou `ready()`: os loaders
      rodam em paralelo e precisam esperar a recuperação da sessão. Componentes novos:
      `TextField`, `Alert`. Mutação ok (redirecionamento externo; token na URL).

- [x] **T5. Início pelo vínculo** (req. 15, 26)
      `/` e `/condominios/:cid` decidem pela situação em `GET /v1/me`: escolher condomínio,
      sem vínculo, aguardando aprovação, aprovado, portaria; guarda de rota por papel;
      404 de condomínio volta para `/`.
      _Verificação:_ testes de cada situação; síndico vê as abas de gestão e morador não.
      _Feito em 2026-11-23:_ `/` e `/condominios/:cid` com guardas nos loaders
      (`requireMe`, `requireMembership`, `requireManager`) e tela de erro da área logada
      (401 → login; `CONDOMINIUM_NOT_FOUND` → início; pendente/recusado → início do
      condomínio). As abas de gestão estão com conteúdo provisório até as T9–T11. Achado: 401
      logo depois de um refresh bem-sucedido agora encerra a sessão (antes, login e tela
      recusada podiam ficar num ciclo). A página provisória da T1 saiu. Mutação ok (guarda
      do síndico).

## Cadastro

- [x] **T6. Cadastro pelo QR Code** (req. 6–9, 23)
      `/c/:code`: dados do condomínio, formulário, login automático, espera. E-mail já
      cadastrado → entrar e concluir com `POST /v1/me/memberships`.
      _Verificação:_ testes: só as unidades do condomínio aparecem; cadastro leva à espera;
      fluxo da conta existente; `ALREADY_MEMBER`.
      _Feito em 2026-11-23:_ `/c/:code` com `UnitPicker` (bloco filtra a unidade) e
      `SelectField`. Depois do cadastro entra sozinho e vai para a espera. E-mail já
      cadastrado → "Entrar e continuar" volta para o mesmo link, que para quem está logado
      pede só a unidade. Quem já tem vínculo com o condomínio (achado pelo `public_code` de
      `/v1/me`) vai direto para ele, então o `ALREADY_MEMBER` quase não aparece; se
      aparecer, a mensagem da API é mostrada. Condomínio sem unidades mostra "cadastro ainda
      não aberto". Mutação ok (filtro de unidades por bloco).

- [x] **T7. Aceite de convite** (req. 10, 12–14)
      `/convite`: lookup, criar conta ou entrar com a existente, telas de usado, vencido e
      revogado.
      _Verificação:_ testes de cada desfecho; o token não fica na URL.
      _Feito em 2026-11-23:_ `/convite` lê o token do fragmento, apaga da URL e consulta o
      convite. Quem já tem conta **entra na própria tela** ("Já tenho conta" ou depois do
      `EMAIL_ALREADY_REGISTERED`): ir para `/entrar` exigiria levar o token na URL de volta
      ou guardá-lo no navegador. Usado, vencido, revogado ou inexistente → "Este convite não
      vale mais" com a orientação de pedir outro. Validade no fuso padrão (`America/Sao_Paulo`):
      o convite público não traz o fuso do condomínio. Mutação ok (fuso na exibição).

- [x] **T8. Corrigir e reenviar** (req. 18)
      Vínculo recusado mostra o motivo e permite trocar unidade/vínculo
      (`PATCH .../memberships/me`). Usa o `public_code` de `/v1/me` (T24 da API, feita).
      _Verificação:_ teste: reenviado volta para a espera.
      _Feito em 2026-11-23:_ na tela do recusado, abaixo do motivo, com a unidade e o vínculo
      atuais já escolhidos. As unidades vêm de `GET /v1/public/condominiums/:code` com o
      `public_code` de `/v1/me`. Só para recusado (pendente espera). Mutação ok (vínculo
      escolhido no corpo).

## Síndico

- [x] **T9. Moradores** (req. 15–19, 24)
      Abas, aprovar com "pode anunciar", recusar com motivo, mudar permissão, remover.
      _Verificação:_ testes: inquilino com regra desligada não fica marcável; remoção pede
      confirmação; a lista recarrega depois de cada ação.
      _Feito em 2026-11-23:_ uma chamada traz a lista inteira e as abas filtram na tela (com a
      contagem de cada uma). Cada cartão envia pelo seu `fetcher`: o erro aparece no cartão
      certo. A caixa "pode anunciar" dos aprovados mostra o que a API gravou (se recusar, volta
      sozinha). Remover vale para aprovado e recusado (pendente se recusa); o síndico não tem
      o botão. Componente novo: `CheckboxField`. Mutação ok (regra de inquilinos; caixa
      controlada).

- [x] **T10. Convites** (req. 10, 11, 13, 14, 17)
      Gerar, copiar link, WhatsApp com mensagem pronta, enviar por e-mail, revogar, lista
      com situação e validade no fuso do condomínio.
      _Verificação:_ testes: o link do WhatsApp leva o `invite_url`; falha de envio mantém o
      link na tela; revogar some da lista de pendentes.
      _Feito em 2026-11-23:_ gerar (unidade, vínculo, pode anunciar com a regra de
      inquilinos), copiar, WhatsApp do síndico (`wa.me/?text=`) com condomínio, unidade,
      validade e link; enviar por e-mail (mostra o link novo); cancelar. **Achado na API:** se
      o envio falha (502), o link antigo já parou e o novo não volta na resposta; a tela orienta
      a cancelar e gerar outro (ver pendências). Também corrigido um erro de tempo na T7 (o
      formulário de login do convite aparecia uma renderização depois do aviso). Mutação ok
      (link na mensagem do WhatsApp).

- [x] **T11. Dados do condomínio, blocos e unidades** (req. 2, 3, 13)
      _Verificação:_ testes: salvar dados; criar/renomear/excluir bloco e unidade com os
      erros da API (`BLOCK_NOT_EMPTY`, `UNIT_HAS_RESIDENTS`...).
      _Feito em 2026-11-23:_ aba Condomínio: dados (fuso numa lista com os fusos do Brasil;
      o atual entra se não estiver nela), blocos (criar, renomear, excluir com confirmação) e
      unidades (criar; tocar no número para editar ou excluir). Erros da API aparecem no
      bloco ou na unidade. Links para portaria e cartaz do QR Code (T12). Mutação ok (regra
      de inquilinos no corpo).

- [x] **T12. Portaria e QR Code** (req. 4, 6)
      Acesso da portaria (e-mail e senha) e cartaz do QR Code para imprimir. O cartaz usa o
      `public_code` de `/v1/me` (T24 da API, feita).
      _Verificação:_ testes: salvar acesso da portaria; o QR Code codifica `/c/<código>`.
      _Feito em 2026-11-23:_ `/condominios/:cid/portaria` (criar ou trocar o acesso; a senha
      não fica no campo depois de salvar) e `/condominios/:cid/qr-code` (cartaz com o QR gerado
      no navegador pela biblioteca `qrcode`, botão de imprimir; na impressão somem cabeçalho e
      abas). Os dois abrem pela aba Condomínio. O teste compara o QR da tela com o gerado
      para `/c/K7M2Q9XA`. Mutação ok (link errado no QR).

- [x] **T13. Troca de síndico e unidade do síndico** (req. 5)
      Pela lista de moradores (síndico) e pela tela do admin. Campo "Minha unidade" para o
      síndico (`PATCH .../memberships/me`), com aviso antes da troca se ele não tiver
      unidade (sai do condomínio). (T23 da API, feita.)
      _Verificação:_ testes: depois da troca, as abas de gestão somem para quem passou o
      papel; síndico sem unidade vê o aviso antes de confirmar.
      _Feito em 2026-11-23:_ "Passar o papel de síndico" nos aprovados da aba Moradores, com
      confirmação e o aviso certo (continua morador / sai do condomínio). Depois da troca vai
      para o início do condomínio, sem as abas (ou para `/`, se saiu). "Minha unidade" na aba
      Condomínio. A troca pelo admin fica na T14, com a tela do admin. Mutação ok (aviso do
      síndico sem unidade).

## Admin e portaria

- [x] **T14. Tela do admin** (req. 1)
      Lista, cadastrar condomínio + síndico, trocar síndico por e-mail.
      _Verificação:_ testes: cadastro mostra o código do QR Code; quem não é admin não vê a tela.
      _Feito em 2026-11-23:_ `/admin` (o início mostra o atalho para quem é admin): lista com
      síndico e código do QR Code, cadastro de condomínio + síndico (com fuso) e troca/definição
      de síndico por e-mail (a parte do admin da T13). Os fusos do Brasil foram para
      `src/lib/timezones.ts`. Mutação ok (checagem de admin).

- [x] **T15. Entrada da portaria** (req. 4)
      Tela inicial da portaria (o painel vem na spec 005) e sair.
      _Verificação:_ teste: portaria não vê vagas nem gestão.
      _Feito em 2026-11-23:_ a portaria entra direto na própria tela (feita na T5), agora com o
      aviso de usar Sair no fim do turno (sessão de 30 dias da API). Testes: sem vagas nem
      abas; as cinco telas de gestão digitadas na URL voltam para a entrada; sair. Mutação
      ok (portaria caindo na tela de morador).

## Fechamento

- [x] **T16. Validação dos critérios de aceite da spec 001 (lado web)**
      Roteiro de cada cenário da spec no navegador, contra a API local, no celular (360 px)
      e no computador. Atualizar a coluna **Web** em `vagou-specs/specs/README.md`.
      _Verificação:_ todos os cenários passam de ponta a ponta.
      _Feito em 2026-11-23:_ roteiro automático no Chrome sem janela contra a API e o web
      locais (banco `vagou_e2e` só para isso, apagado no fim; e-mails lidos do log da API com
      `NOTIFIER=console`). Cada pessoa num contexto do navegador separado, a 360 px; mais uma
      passada a 1280 px. **11/11 ok:** os 10 cenários da spec (no de remoção, "a vaga some" e
      "reserva estornada" ficam com as specs 002 e 006) e todas as telas do síndico no
      computador sem rolagem horizontal. O cenário "convite expirado" foi validado com convite
      revogado no navegador e com o vencido nos testes da T7 (no navegador exigiria esperar 7
      dias). O roteiro ficou fora do repositório (depende do Chrome desta máquina).
