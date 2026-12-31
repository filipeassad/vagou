# 006 — Cancelamento, estorno e atraso

## Problema

Reservas dão errado: o locatário desiste, a vaga está ocupada por outro carro,
o locador precisa da vaga de volta, ou o veículo não sai no horário. Sem regras
claras e automáticas, cada caso vira uma discussão entre vizinhos — justamente o
constrangimento que o produto promete eliminar. A meta do MVP é menos de 2% de
transações com disputa.

## Objetivos

- Cada situação de falha tem uma regra conhecida **antes** da reserva.
- Estornos acontecem automaticamente dentro do período de retenção (escrow),
  sem a plataforma movimentar dinheiro manualmente (princípio II).
- O atraso tem consequência clara e transparente, prevista no Termo de Responsabilidade.

## Fora do escopo

- Mediação de danos ao veículo ou à vaga (responsabilidade do morador, conforme termo).
- Multas internas do condomínio (aplicadas pelo síndico fora do sistema).
- Cobrança judicial ou negativação.

## Requisitos

### Cancelamento pelo locatário

1. O locatário DEVE poder cancelar uma reserva confirmada.
2. O reembolso DEVE seguir a política de cancelamento, exibida **antes** do pagamento:
   - até **24 horas** antes do início: reembolso **integral** do preço;
   - entre 24 horas antes e o início: reembolso de **50%** do preço; os outros
     50% são divididos normalmente (85% locador, 15% plataforma);
   - depois do início: **sem reembolso**.
   Em todos os casos, a taxa do gateway paga pelo locatário **não** é devolvida
   (req. 17).
3. QUANDO uma reserva for cancelada, o intervalo DEVE voltar a ficar disponível e
   locador e portaria DEVEM ser notificados.

### Cancelamento pelo locador

4. SE o locador cancelar uma reserva confirmada, ENTÃO o locatário DEVE receber
   estorno integral.
5. O sistema DEVE registrar os cancelamentos feitos pelo locador (para eventual
   restrição de quem cancela com frequência).

### Cancelamentos automáticos

6. QUANDO um morador for removido do condomínio (spec 001, req. 25), as reservas
   futuras dele DEVEM ser canceladas com estorno **integral** ao locatário (seja o
   removido o locatário ou o locador).
7. QUANDO a cobrança de uma mensalidade recorrente falhar (spec 004, req. 27), a
   reserva DEVE ser encerrada ao fim do período já pago, e o passe deixa de valer
   a partir daí (spec 005).

### Mensalidade

8. Na mensalidade, o valor de **cada mês pago** DEVE ficar retido (escrow) nas
   primeiras 24 horas daquele mês.
9. Problemas no meio do mês (ex.: vaga ocupada no dia 15) DEVEM ser registrados
   como reclamação ao síndico, **sem estorno automático**.

### Vaga ocupada indevidamente

10. O locatário DEVE poder abrir uma reclamação de "vaga ocupada" durante o
   período de retenção (até 24h após o início).
11. A reclamação DEVE ser confirmada ou recusada pela **portaria** ou pelo **síndico**.
12. QUANDO a reclamação for confirmada, o locatário DEVE receber estorno integral.
13. ENQUANTO houver reclamação aberta, o valor do locador NÃO DEVE ser liberado.

### Estorno

14. Todo estorno DEVE ser feito pelo gateway, revertendo o split proporcionalmente.
15. Um estorno NÃO DEVE ser executado mais de uma vez para a mesma reserva.
16. SE o estorno falhar no gateway, ENTÃO o sistema DEVE tentar novamente e alertar
    a plataforma se não conseguir.
17. A taxa do gateway paga pelo locatário:
    - **não** é devolvida quando o próprio locatário cancela;
    - **é** devolvida quando o cancelamento for do locador, por vaga ocupada ou
      por morador removido; nesses casos a plataforma absorve o custo da taxa.
18. Após o fim do período de retenção sem reclamação, o valor do locador DEVE ser
    liberado para saque (spec 003).

### Atraso

19. O atraso DEVE ser medido pela saída registrada pela portaria, depois do
    horário limite + tolerância de saída da vaga (spec 005, req. 9 e 20). ENQUANTO
    houver um "já saí" sem confirmação, o atraso NÃO DEVE ser cobrado (spec 005, req. 22).
20. QUANDO o veículo passar do horário limite + tolerância, o sistema DEVE
    notificar o locatário e o locador.
21. O valor do atraso DEVE ser: **horas de atraso × preço da hora da vaga ×
    multiplicador**. Cada hora **iniciada** depois da tolerância conta como hora
    cheia. O multiplicador é definido pelo **síndico** para o condomínio, com
    padrão de **2x**.
22. A regra de atraso, com o multiplicador e um exemplo em reais, DEVE aparecer de
    forma **clara** no checkout e no Termo de Responsabilidade, antes do pagamento.
23. O atraso DEVE ser cobrado por uma **nova cobrança Pix** enviada ao locatário,
    com o mesmo split 85/15 e a taxa do gateway somada (spec 003, req. 10).
24. ENQUANTO houver cobrança de atraso em aberto, o locatário NÃO DEVE conseguir
    fazer novas reservas.

### Próximo locatário prejudicado

25. SE o atraso de um veículo ocupar o horário da próxima reserva da mesma vaga,
    ENTÃO o próximo locatário DEVE receber estorno **proporcional** ao tempo que
    ficou sem a vaga. O estorno sai da reserva dele (85% locador, 15% plataforma);
    o locador é compensado pela cobrança de atraso do locatário anterior.
26. O próximo locatário e a portaria DEVEM ser avisados assim que o atraso
    começar a invadir a próxima reserva.

## Critérios de aceite

```
Cenário: locatário cancela com antecedência
  Dado uma reserva de R$ 80,00 que começa daqui a 3 dias
  Quando o locatário cancela
  Então recebe o reembolso integral de R$ 80,00

Cenário: locatário cancela em cima da hora
  Dado uma reserva de R$ 80,00 que começa daqui a 2 horas (menos de 24 horas)
  Quando o locatário cancela
  Então recebe R$ 40,00 de volta (50%)
  E os outros R$ 40,00 são divididos: R$ 34,00 ao locador e R$ 6,00 à plataforma
  E a taxa do gateway não é devolvida

Cenário: cancelamento depois do início
  Dado uma reserva que começou há 30 minutos
  Quando o locatário cancela
  Então não há reembolso

Cenário: locador cancela
  Dado uma reserva confirmada de R$ 80,00
  Quando o locador cancela
  Então o locatário recebe R$ 80,00 de volta
  E o locador e a plataforma não ficam com nenhum valor dessa reserva
  E o intervalo volta a ficar disponível

Cenário: vaga ocupada
  Dado uma reserva que começou há 1h
  Quando o locatário reporta vaga ocupada e a portaria confirma
  Então o estorno integral é feito e o valor do locador nunca é liberado

Cenário: cobrança de atraso
  Dado uma vaga a R$ 10,00/hora, multiplicador 2x (padrão do síndico) e tolerância de saída de 15 min
  E uma reserva até as 18h
  Quando a portaria registra a saída às 19h40
  Então o locatário recebe uma cobrança Pix de 2 horas × R$ 10,00 × 2 = R$ 40,00 (+ taxa)
  E não consegue reservar outra vaga até pagar

Cenário: próximo locatário prejudicado
  Dado uma reserva de R$ 80,00 das 18h às 22h (4 horas)
  E o veículo da reserva anterior só sai às 19h
  Então o próximo locatário recebe R$ 20,00 de volta (1 de 4 horas)

Cenário: liberação após escrow
  Dado uma reserva que começou há 24h sem reclamação
  Então o valor do locador é liberado para saque
```

## Casos de borda

- Reclamação de vaga ocupada aberta 23h59 após o início.
- Locatário sai antes do fim: há reembolso proporcional? (sugestão: não)
- Locatário não paga a cobrança de atraso: além de não poder reservar, algo mais?
- Estorno ao próximo locatário quando o valor do locador da reserva dele já foi
  liberado (atraso acontece depois das 24h de escrow, em reservas longas).

## Decisões

- **Política de cancelamento:** integral até 24h antes; 50% depois (os 50% retidos
  divididos 85/15); sem reembolso depois do início (req. 2).
- **Taxa do gateway no estorno:** não volta quando o locatário cancela; volta,
  paga pela plataforma, quando a culpa não é dele (req. 17).
- **Morador removido:** estorno integral ao locatário (req. 6).
- **Escrow na mensalidade:** 24h no início de cada mês pago; problemas no meio do
  mês viram reclamação ao síndico (req. 8–9).
- **Vaga ocupada:** confirmada pela portaria ou pelo síndico (req. 11).
- **Medição do atraso:** pela saída registrada na portaria, com tolerância de saída (req. 19).
- **Valor do atraso:** horas iniciadas × preço da hora × multiplicador; multiplicador
  definido pelo síndico, padrão 2x; mostrado com transparência antes do pagamento
  (req. 21–22).
- **Cobrança do atraso:** nova cobrança Pix; locatário bloqueado para novas
  reservas até pagar (req. 23–24).
- **Próximo locatário:** estorno proporcional, saindo da reserva dele (85/15); o
  locador é compensado pela cobrança de atraso (req. 25).

## Perguntas em aberto

Nenhuma.
