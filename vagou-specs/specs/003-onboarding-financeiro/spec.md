# 003 — Onboarding financeiro do locador

## Problema

Para que o pagamento seja dividido na origem (85% locador / 15% plataforma) sem
o dinheiro passar pela conta da plataforma (constituição, princípio II), cada
locador precisa de um recebedor/subconta no gateway de pagamentos. Esse cadastro
precisa ser simples, ou o morador desiste de anunciar. Depois de receber, o
locador precisa acompanhar e sacar o que ganhou sem sair do app.

## Objetivos

- O locador informa os dados exigidos uma vez e passa a poder receber pagamentos.
- O locador acompanha quanto vai receber, quando o valor fica liberado, e saca
  pelo próprio app.

## Fora do escopo

- Locador Pessoa Jurídica.
- Antecipação de recebíveis.
- Emissão de NFS-e (tratada em spec futura de fiscal).

## Requisitos

### Cadastro do recebedor

1. O locador DEVE informar os dados exigidos pelo gateway para receber como
   pessoa física: no mínimo nome completo, CPF, e-mail e os dados de destino do
   saque. A lista completa depende do gateway (ver
   [discovery/gateway-pagarme.md](../../discovery/gateway-pagarme.md), seção 4).
   Dados que o app já tem (nome, e-mail, telefone, endereço do condomínio) DEVEM
   vir pré-preenchidos.
2. O sistema DEVE validar o formato do CPF e dos demais dados antes de enviar ao gateway.
3. QUANDO os dados forem enviados, o sistema DEVE criar o recebedor no gateway e
   exibir o status (em análise, aprovado, recusado).
4. SE o gateway recusar o cadastro, ENTÃO o sistema DEVE informar o motivo ao
   locador e permitir corrigir os dados.
5. ENQUANTO o onboarding financeiro não estiver aprovado, as vagas do locador NÃO
   DEVEM aparecer na busca.
6. O locador DEVE poder alterar os dados de destino do saque; a alteração DEVE ser
   refletida no gateway.
7. CPF, dados bancários e chave Pix NÃO DEVEM ser exibidos completos em nenhuma
   tela após o cadastro (ex.: mascarar `***.456.789-**`).
8. O locador DEVE aceitar os termos de uso como locador antes de concluir.

### Valores, taxas e arredondamento

9. A comissão da plataforma é de 15% do valor da reserva, calculada em centavos e
   **arredondada para baixo**; o centavo restante do arredondamento fica com o
   locador.
10. A taxa do gateway DEVE ser paga pelo **locatário**: ela é somada ao preço na
    hora do pagamento e exibida separada antes de pagar (spec 004). O locador
    recebe exatamente 85% do preço anunciado, e a taxa não sai da comissão da
    plataforma.

### Extrato e saque

11. O locador DEVE ver um extrato com: reservas pagas, valor bruto, comissão da
    plataforma (15%), valor líquido e data de liberação.
12. O locador DEVE ver o saldo **retido** (ainda no período de escrow) e o saldo
    **disponível** para saque.
13. O locador DEVE poder sacar o saldo disponível pelo próprio app, **sob demanda**.
    O saque DEVE sair da subconta do locador no gateway direto para os dados de
    destino dele, sem passar pela conta da plataforma (princípio II).
14. O locador PODE ativar o **saque automático semanal**, que transfere o saldo
    disponível uma vez por semana.
15. Valores ainda no período de escrow (24h após o início da reserva) ou com
    reclamação aberta NÃO DEVEM ser sacados, nem sob demanda nem no automático.
16. SE o saque falhar no gateway, ENTÃO o locador DEVE ser informado e o valor
    DEVE continuar disponível.

## Critérios de aceite

```
Cenário: onboarding aprovado
  Dado um morador aprovado sem dados financeiros
  Quando ele informa os dados exigidos válidos
  Então um recebedor é criado no gateway
  E, após aprovação, suas vagas passam a aparecer na busca

Cenário: CPF inválido
  Quando o locador informa um CPF com dígito verificador errado
  Então o sistema recusa antes de chamar o gateway

Cenário: taxa paga pelo locatário
  Dado uma vaga anunciada por R$ 65,00 e taxa do Pix de 0,99%
  Quando o locatário paga
  Então o total é R$ 65,65 (R$ 0,65 de taxa, exibida antes do pagamento)
  E o locador recebe R$ 55,25 (85% de R$ 65,00)

Cenário: saque automático respeita o escrow
  Dado um locador com saque automático semanal
  E uma reserva que começou há 10 horas
  Quando chega o dia do saque automático
  Então o valor dessa reserva não é transferido

Cenário: arredondamento a favor do locador
  Dado uma reserva paga de R$ 65,05
  Então a comissão da plataforma é R$ 9,75 (15% = R$ 9,7575, arredondado para baixo)
  E o locador recebe R$ 55,30, antes de taxas repassadas a ele

Cenário: saque pelo app
  Dado um locador com R$ 120,00 disponíveis e R$ 40,00 retidos
  Quando ele solicita o saque
  Então R$ 120,00 são transferidos da subconta dele para o destino cadastrado
  E os R$ 40,00 retidos continuam retidos até o fim do escrow
```

## Casos de borda

- Morador menor de idade ou CPF com pendência no gateway.
- Dados de destino do saque de titularidade diferente do CPF informado.
- Gateway fora do ar durante o cadastro ou o saque.
- Locador removido do condomínio com saldo retido ou disponível a receber.
- Saque de valor muito baixo, em que a tarifa de transferência consome o valor.
- Locador troca a conta de destino por uma de outro CPF (o gateway não permite).

## Decisões

- **Gateway:** Pagar.me no início, com a integração isolada para permitir troca
  futura (constituição, restrições técnicas).
- **Taxa do gateway:** paga pelo locatário, somada no checkout (req. 10).
- **Saque:** pelo app, sob demanda, com opção de automático semanal; nunca antes
  do fim do escrow (req. 13–15).
- **Arredondamento:** comissão arredondada para baixo; o centavo fica com o locador (req. 9).
- **Lucro por reserva:** com a taxa paga pelo locatário, a plataforma fica com os
  15% menos o imposto (~6% da comissão). Há lucro mesmo em reservas pequenas
  (ver [discovery](../../discovery/gateway-pagarme.md), seção 5).

## Perguntas em aberto

Dependem de pesquisa e contato com o Pagar.me, não de decisão de produto. Estão
detalhadas em [discovery/gateway-pagarme.md](../../discovery/gateway-pagarme.md):

1. Campos obrigatórios do recebedor pessoa física (define o formulário do req. 1).
2. Destino do saque: chave Pix ou só conta bancária.
3. Taxas reais do contrato (Pix, cartão, split, saque) e quem paga a tarifa de saque.
4. Mensalidade recorrente (spec 002): Pix Automático com split existe, ou só cartão?
