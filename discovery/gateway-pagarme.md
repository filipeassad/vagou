# Discovery: integração com o Pagar.me

> **Status:** em andamento | **Relacionado a:** specs 002 (mensalidade, valor
> mínimo), 003 (recebedor, saque), 004 (checkout Pix), 006 (estorno, escrow)
> **Princípios afetados:** II (dinheiro não passa pela plataforma), III (webhook
> idempotente), VI (dados pessoais), VIII (custo)
> **Última atualização:** 2026-11-22

## 1. Perguntas que este discovery responde

1. Quais dados o Pagar.me exige para criar um recebedor pessoa física (locador)?
2. O saque pode ir para uma chave Pix ou exige conta bancária?
3. Como funcionam split, taxas e transferências (saque)?
4. Como implementar o escrow de 24h (princípio II) com o Pagar.me?
5. O Pagar.me suporta a mensalidade recorrente com split (spec 002)?
6. Quanto custa e se a plataforma tem lucro por reserva.

## 2. O que já sabemos (documentação pública)

### 2.1 Recebedor (locador)

- Na API v5, os dados cadastrais vão no objeto `register_information`, com
  `type: individual` para pessoa física. Nome, e-mail, documento e tipo, que antes
  ficavam na raiz do recebedor, passaram para esse objeto.
- O recebedor tem uma **conta bancária padrão** (`default_bank_account`) e
  **configurações de transferência** (`transfer_settings`).
- Troca de conta bancária: a conta nova precisa ter o **mesmo CPF** da anterior.
- **Não encontramos** menção a chave Pix como destino do recebedor. Indício forte de
  que **conta bancária é obrigatória**. Confirmar.

### 2.2 Split

- Cada cobrança define regras de divisão por recebedor (valor ou percentual).
- Pelo menos um recebedor DEVE ser responsável por:
  - `liable`: chargebacks (contestação no cartão);
  - `charge_processing_fee`: pagar a taxa do gateway;
  - o resto da divisão (centavos que sobram).
- Pix com split está disponível para contas com afiliação Pagar.me.

### 2.3 Transferências (saque)

- `transfer_settings`: `transfer_enabled` (liga/desliga), `transfer_interval`
  (`daily`, `weekly`, `monthly`) e `transfer_day`.
- Alterável por API (`PATCH /core/v5/recipients/{id}/transfer-settings`).
- Também há saque sob demanda via API.

### 2.4 Recorrência

- O Pagar.me tem **assinaturas** (cobrança em intervalos definidos) com objeto de
  **split**, então mensalidade recorrente com divisão 85/15 parece possível no
  **cartão de crédito**.
- **Não encontramos** documentação de **Pix Automático** (Pix recorrente) no
  Pagar.me. Confirmar.

## 3. Decisões de desenho (propostas)

### 3.1 Quem paga a taxa (decidido na spec 003: locatário)

A taxa é somada ao preço no checkout. Na divisão, a **plataforma** fica marcada
como responsável pela taxa (`charge_processing_fee`) e pelo resto, e recebe o
valor da taxa somado aos seus 15%. Assim o locador recebe exatamente 85% do preço
anunciado.

Como a taxa é percentual sobre o **total** (preço + taxa), o valor somado precisa
ser calculado "por dentro": `taxa = preço × t / (1 − t)`.

| Exemplo (taxa Pix 0,99%) | Valor |
| --- | --- |
| Preço anunciado | R$ 65,00 |
| Taxa somada ao locatário | R$ 0,65 |
| Total pago pelo locatário | R$ 65,65 |
| Locador (85% do preço) | R$ 55,25 |
| Plataforma (15% + taxa) | R$ 10,40, dos quais R$ 0,65 vão para o Pagar.me |
| Plataforma líquido | R$ 9,75 |

### 3.2 Escrow de 24h e saque

**Problema:** se a transferência automática do Pagar.me estiver ligada, o saldo
pode ser transferido para o locador **antes** de completar 24h do início da
reserva. Aí um estorno por "vaga ocupada" (spec 006) não teria saldo para reverter.

**Proposta:**

- `transfer_enabled = false` em todos os recebedores (o Pagar.me nunca transfere sozinho).
- A **plataforma controla o saque** pela API:
  - **sob demanda:** o locador pede no app; a API só libera o valor de reservas
    que já passaram das 24h e sem reclamação aberta;
  - **automático semanal (opcional):** um agendamento da própria `vagou-api` faz o
    mesmo saque toda semana, em vez da transferência automática do Pagar.me.
- Isso atende à spec 003 (saque pelo app, req. 13) e ao princípio II: o dinheiro
  sai da subconta do locador direto para a conta dele.

**Confirmar:** se o recebedor (locador) tem acesso a algum painel do Pagar.me
onde poderia sacar sozinho, burlando o escrow.

### 3.3 Mensalidade recorrente

- Se o Pagar.me não tiver Pix Automático com split: **mensalidade recorrente só
  no cartão de crédito** no MVP; mensalidade pré-paga em Pix ou cartão.
- Taxa do cartão (~4,19% à vista na oferta pública) é bem maior que a do Pix. Se
  a regra "locatário paga a taxa" valer também para o cartão, o total fica mais caro.

## 4. Formulário do locador (proposta para o req. 1 da spec 003)

A confirmar com a referência "Criar recebedor" da v5 e com o sandbox. Campos que
gateways brasileiros costumam exigir para pessoa física:

| Campo | Já temos? | Observação |
| --- | --- | --- |
| Nome completo | Sim (cadastro) | |
| E-mail | Sim (cadastro) | |
| Telefone | Sim (cadastro) | |
| CPF | Não | Pedido só aqui (princípio VI) |
| Data de nascimento | Não | Provável |
| Nome da mãe | Não | Possível (KYC) |
| Endereço | Parcial | Endereço do condomínio + unidade pode pré-preencher |
| Renda mensal | Não | Provável (KYC) |
| Profissão | Não | Provável (KYC) |
| Conta bancária (banco, agência, conta, tipo, titular) | Não | Provavelmente obrigatória; mesmo CPF do recebedor |
| Site (`site_url`) | Não | Aparece na doc de PF; verificar se é obrigatório e o que enviar |

Pré-preencher o que já existe para reduzir o atrito (objetivo da spec 003).

## 5. Custos e lucro por reserva

Com o locatário pagando a taxa do gateway, a plataforma fica com os **15%
inteiros**, descontados apenas:

- **imposto** sobre a comissão (Simples Nacional ~6%, segundo o PRD);
- **tarifas que não são por transação** e que a regra de repasse não cobre (a
  confirmar): tarifa por transferência (saque), taxa de split, antifraude fixa no cartão.

| Reserva | Comissão 15% | Imposto (~6% da comissão) | Lucro por reserva |
| --- | --- | --- | --- |
| R$ 10 | R$ 1,50 | R$ 0,09 | **R$ 1,41** |
| R$ 20 | R$ 3,00 | R$ 0,18 | **R$ 2,82** |
| R$ 65 (ticket médio do PRD) | R$ 9,75 | R$ 0,59 | **R$ 9,16** |

**Conclusão:** sim, há lucro em toda reserva, mesmo nas pequenas. O valor
mínimo de R$ 20 (spec 002) deixou de ser necessário para cobrir a taxa do
gateway. Pode ser mantido por outro motivo (evitar reservas muito pequenas) ou
reduzido. Atenção à **tarifa de saque**: se for fixa por transferência, quem paga
(locador ou plataforma)?

## 6. Perguntas em aberto

1. Quais campos são obrigatórios para recebedor PF na v5? (seção 4)
2. O destino do saque pode ser chave Pix, ou só conta bancária?
3. O recebedor tem acesso a painel próprio do Pagar.me? (risco ao escrow, 3.2)
4. Em quanto tempo o valor de um Pix fica disponível no saldo do recebedor (D+0, D+1)?
5. Existe Pix Automático com split? Se não, recorrência só no cartão?
6. Taxas reais do contrato: Pix, cartão, split, transferência/saque, antifraude.
7. Tarifa de saque: quem paga? Existe valor mínimo para sacar?
8. O estorno de Pix com split devolve proporcionalmente de cada recebedor?
   E a taxa do gateway é devolvida no estorno?
9. Manter o valor mínimo de R$ 20 por reserva (spec 002) ou reduzir?
10. Chargeback dividido 85/15 (spec 004, req. 28): o Pagar.me permite marcar
    **os dois** recebedores como responsáveis (`liable`) e debita
    proporcionalmente? Se não, como compensar a parte do outro?

## 7. Próximos passos

- [ ] Criar conta de teste (sandbox) no Pagar.me
- [ ] Ler a referência v5: criar recebedor, split, Pix, assinaturas, transferências, estornos
- [ ] Contato com o comercial: taxas, afiliação para Pix com split, Pix Automático
- [ ] Prova de conceito no sandbox: criar recebedor PF, cobrar Pix com split
      85/15 + taxa somada, receber webhook, estornar, sacar via API
- [ ] Atualizar a spec 003 (req. 1, formulário) e a spec 002 (valor mínimo)
- [ ] Registrar as decisões técnicas no `plan.md` da 003 no `vagou-api`

## Fontes

- [Pagar.me — mudanças na criação de recebedores (v5)](https://docs.pagar.me/page/novas-regras-para-cria%C3%A7%C3%A3o-de-sellers-de-marketplace-c-v5)
- [Pagar.me — criar recebedor](https://docs.pagar.me/reference/criar-recebedor-1)
- [Pagar.me — recebedores](https://docs.pagar.me/reference/recebedores-1)
- [Pagar.me — atualizar configurações de transferência](https://docs.pagar.me/reference/atualizar-informa%C3%A7%C3%B5es-de-transfer%C3%AAncia-1)
- [Pagar.me — split](https://docs.pagar.me/reference/split-1)
- [Pagar.me — split na recorrência](https://docs.pagar.me/reference/split-na-recorr%C3%AAncia)
- [Pagar.me — Pix](https://docs.pagar.me/reference/pix-2)
- [Pagar.me — assinaturas](https://docs.pagar.me/reference/assinaturas-1)
- [Pagar.me — ofertas (taxas públicas)](https://www.pagar.me/ofertas)
- [Celcoin — Pix Automático com split](https://celcoin.com.br/articles/pix-automatico-split-pagamento/)
