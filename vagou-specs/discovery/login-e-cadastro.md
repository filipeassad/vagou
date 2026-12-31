# Discovery: login, convite de cadastro e envio de códigos

> **Status:** em andamento | **Relacionado a:** spec 001 (req. 11, 13–16),
> [sessao-jwt.md](sessao-jwt.md) | **Princípios afetados:** I (isolamento),
> VI (dados pessoais), VIII (custo), IX (API)
> **Última atualização:** 2026-11-22
>
> **Histórico:** este arquivo substitui `login-por-codigo.md`, que partia da
> premissa errada de login sem senha. O PRD não define o login; a decisão é
> **usuário (e-mail) e senha**, com **código de convite** do síndico para facilitar
> o cadastro.

## 1. Perguntas que este discovery responde

1. Como o condômino se cadastra de forma fácil a partir de um convite do síndico?
2. Como funciona o login com senha de forma segura?
3. Quando o sistema precisa **enviar** algo (convite, recuperação de senha,
   notificações), qual ferramenta usar e quanto custa?

## 2. Os três fluxos

```
CONVITE (cadastro)
Síndico ──gera convite──► API cria código (validade, condomínio, unidade?)
Síndico ──envia──► condômino (link: app.vagou.com.br/convite/ABCD-1234)
Condômino abre o link ──► define nome, e-mail, senha ──► conta criada no condomínio

LOGIN
Morador ──e-mail + senha──► API confere hash da senha ──► sessão (ver sessao-jwt.md)

ESQUECI A SENHA
Morador ──e-mail──► API gera token de uso único (30 min) ──► e-mail com link
Morador abre o link ──► define nova senha ──► sessões antigas são derrubadas
```

## 3. Convite de cadastro

### 3.1 Formatos possíveis

| Formato | Como é | Prós | Contras |
| --- | --- | --- | --- |
| **Convite por unidade** | Um código por unidade (ex.: bloco 2, apto 101) | Já valida o vínculo: dispensa aprovação manual (é a "validação prévia" do PRD) | Síndico precisa gerar e distribuir um por unidade |
| **Código geral do condomínio** | Um código para o prédio inteiro (equivale ao QR Code) | Uma ação só do síndico | Qualquer pessoa com o código se cadastra; continua precisando de aprovação |
| **Os dois** | QR Code/código geral → pendente de aprovação; convite por unidade → aprovado direto | Flexível | Dois fluxos para construir e testar |

### 3.2 Como o convite chega ao condômino

| Opção | Custo | Observações |
| --- | --- | --- |
| **Síndico compartilha o link** (botão "copiar" / "compartilhar no WhatsApp" que abre o WhatsApp do próprio síndico) | **Zero** | Não precisa de API do WhatsApp: é o link `wa.me` / compartilhamento nativo do celular. O síndico já está nos grupos do prédio |
| **Plataforma envia por e-mail** | Quase zero (ver seção 5) | Síndico precisa ter o e-mail do condômino |
| **Plataforma envia por WhatsApp** (API oficial) | ~R$ 0,035 por mensagem | Exige conta Business, template aprovado e o telefone do condômino |
| **Impresso** (código no mural/carta) | Impressão | Bom para convite por unidade entregue na portaria |

### 3.3 Regras de segurança do convite

- Código longo o suficiente para não ser adivinhado (ex.: 8+ caracteres
  aleatórios, sem caracteres ambíguos como 0/O, 1/l)
- Validade (ex.: 7 dias) e revogação pelo síndico
- Convite por unidade: definir se aceita mais de um cadastro (casal, filhos)
- Limitar tentativas de uso de códigos inválidos por IP (evita força bruta)

## 4. Login com senha

- **Identificador:** e-mail (único no sistema). Telefone/CPF como login: ver perguntas
- **Armazenamento:** só o hash da senha, com algoritmo próprio para senhas:
  **Argon2id** (recomendação atual da OWASP) ou bcrypt. Nunca SHA/MD5 simples
- **Regras de senha:** mínimo de 8 caracteres, sem exigir símbolos obrigatórios
  (recomendação NIST atual); bloquear senhas muito comuns
- **Tentativas:** bloqueio temporário após N erros (spec 001, req. 16) e limite por IP
- **Mensagem de erro única:** "e-mail ou senha inválidos" (não revelar se o e-mail existe)
- **Recuperação de senha:** token aleatório, uso único, validade curta (30 min),
  guardado como hash; ao trocar a senha, derrubar todas as sessões
- **Senha, hash e token nunca em logs** (princípio VI)
- **Continuar logado:** tratado em [sessao-jwt.md](sessao-jwt.md)
- Opcional/futuro: verificar o e-mail no cadastro (link de confirmação), login
  com Google/Apple

## 5. Ferramentas de envio

Com login por senha, o envio deixa de ser parte de **todo** login e passa a ser
usado só em: recuperação de senha, convite (se a plataforma enviar) e
notificações (aprovação do síndico, reserva confirmada etc.). O volume e o custo
caem muito.

| Canal | Fornecedores | Custo aproximado | Observações |
| --- | --- | --- | --- |
| **E-mail** | **Resend**, Cloudflare Email Service, (Brevo, Postmark). ~~Amazon SES~~ descartado: problema na conta AWS | Resend: grátis até 3.000/mês (máx. 100/dia); Pro US$ 20/mês para 50.000. Cloudflare: Workers Paid (US$ 5/mês) com 3.000 inclusos, depois US$ 0,35 por 1.000 | Suficiente para recuperação de senha e notificações no MVP |
| **WhatsApp** | API oficial da Meta (Cloud API) direto, ou via BSP (Twilio, Zenvia, Gupshup) | ~US$ 0,0068 (~R$ 0,035) por mensagem de autenticação/utilidade no Brasil (fontes de terceiros) | Interessante para notificações (o morador vive no WhatsApp). Exige conta Business verificada, número dedicado, templates aprovados e opt-in |
| **SMS** | Zenvia, Twilio, outros agregadores BR | ~R$ 0,08 a R$ 0,12 por SMS (valores antigos, pedir cotação) | Provavelmente desnecessário no MVP |

### 5.1 Cloudflare (já usada no projeto imoveis-pantanal)

O `imoveis-pantanal-server` usa **Cloudflare R2** como storage (via SDK S3, em
`src/config/r2.js`). A mesma conta Cloudflare oferece:

- **Email Service (envio):** em **beta público** desde abril/2026, só para e-mail
  transacional. Exige **Workers Paid** (US$ 5/mês), 3.000 e-mails inclusos e
  US$ 0,35 por 1.000 depois. O envio é pensado para ser feito de dentro de um
  Cloudflare Worker; a `vagou-api` (Fastify) provavelmente precisaria de um Worker
  intermediário, a não ser que haja API REST. **Verificar na documentação.**
- **Email Routing:** só recebe/encaminha e-mails. Não serve para enviar.
- **Pages / R2:** candidatos para hospedar o `vagou-web` (estático) e arquivos.

## 6. Estimativa de custo de envio

Premissas: mês 12 com 223 condomínios e ~100 moradores ativos cada (~22.300).

| Uso | Volume/mês estimado | Custo com e-mail (Resend) |
| --- | --- | --- |
| Recuperação de senha (~3% dos usuários/mês) | ~700 | Grátis |
| Convites enviados pela plataforma (crescimento ~10 condomínios/semana × 100) | ~4.000 | Resend Pro US$ 20 (ou ~grátis se o síndico compartilhar o link) |
| Notificações (aprovação, reservas) | depende das specs 004–006 | Avaliar quando as specs forem fechadas |

Se o convite for compartilhado pelo próprio síndico (seção 3.2), o MVP cabe no
plano grátis do Resend.

## 7. Recomendação inicial (para discutir)

1. **Login com e-mail e senha** (Argon2id), bloqueio por tentativas e recuperação
   de senha por e-mail.
2. **Convite: os dois formatos** se o esforço couber no MVP; se não, começar pelo
   **código geral + aprovação do síndico** (já previsto nos req. 1–7) e adicionar o
   convite por unidade depois.
3. **Envio do convite pelo próprio síndico** (copiar link / compartilhar no
   WhatsApp dele), custo zero e sem integração. Envio pela plataforma fica para depois.
4. **E-mail transacional com Resend** (recuperação de senha e notificações).
   Reavaliar Cloudflare Email Service quando sair do beta.
5. **WhatsApp oficial** fica para a fase de notificações, não para o login.
6. Envio isolado em um **adaptador de notificação** na `vagou-api`.

### 7.1 Preferências do produto (2026-11-22)

Decididas na spec 001 (req. 10):

- O síndico pode compartilhar o convite ele mesmo (link que abre o WhatsApp dele)
  **ou** pedir que a plataforma envie.
- Envio pela plataforma: **e-mail via Cloudflare Email Service** e **WhatsApp
  automatizado via API oficial da Meta**.

Pontos de atenção dessa escolha:

- O Cloudflare Email Service ainda está em **beta**. Manter o envio atrás do
  adaptador de notificação para trocar por Resend se o beta mudar ou não atender.
  Confirmar se é possível enviar a partir da `vagou-api` sem um Worker intermediário.
- O WhatsApp automatizado no MVP exige: conta Meta Business verificada (CNPJ),
  número de telefone dedicado, templates aprovados pela Meta e opt-in do
  condômino. O custo é por mensagem entregue (~R$ 0,035). Sugestão: começar o
  processo de aprovação na Meta cedo, porque não depende de código e pode demorar.

## 8. Perguntas em aberto

(também registradas na spec 001)

- ~~Convite por unidade, código geral ou os dois?~~ Decidido: QR Code = geral
  com aprovação; convite = por unidade, pré-validado
- ~~Quem envia o convite?~~ Decidido: os dois (ver 7.1)
- ~~QR Code continua?~~ Decidido: sim, com aprovação do síndico
- ~~Convite de uso único ou vários usos?~~ Decidido: individual, uso único, 7 dias de validade
- ~~Login por e-mail ou telefone/CPF?~~ Decidido: só e-mail (CPF fica no onboarding financeiro)
- Verificar o e-mail no cadastro é obrigatório no MVP?
- Login com Google/Apple entra em algum momento?

## 9. Próximos passos

- [ ] Responder as perguntas da seção 8
- [ ] Criar conta no Resend (plano grátis) e verificar o domínio de envio
- [ ] Prova de conceito na `vagou-api`: e-mail de recuperação de senha via Resend
- [ ] Atualizar os requisitos 13 e 14 da spec 001 com o formato de convite escolhido

## Fontes

Preços coletados em novembro de 2026, na maioria de fontes de terceiros.
Confirmar nas páginas oficiais antes de decidir.

- Senhas: [OWASP — Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html),
  [OWASP — Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html),
  [OWASP — Forgot Password Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html),
  [NIST SP 800-63B](https://pages.nist.gov/800-63-4/sp800-63b.html)
- E-mail: [Resend pricing (oficial)](https://resend.com/pricing.md),
  [Amazon SES pricing (oficial)](https://aws.amazon.com/ses/pricing/)
- Cloudflare Email Service: [documentação (preview)](https://04ce0f9a.previews.developers.cloudflare.com/email-service/),
  [Bavimail — comparação de preços](https://bavimail.com/compare/cloudflare-email),
  [AgentMail — Cloudflare Email Service](https://www.agentmail.to/blog/cloudflare-vs-agentmail)
- WhatsApp: [Vectalk — preços no Brasil](https://vectalk.com.br/blog/en/whatsapp-api-pricing-brazil/),
  [wabaindex — preços no Brasil](https://wabaindex.com/learn/whatsapp-api-pricing-brazil),
  [Zenvia — regras de cobrança 2026](https://zenvia.com/novas-regras-cobranca-whatsapp-2026/)
- SMS: [Zenvia SMS](https://zenvia.com/sms/), [Twilio Verify pricing](https://www.twilio.com/en-us/user-authentication-identity/pricing/verify)
