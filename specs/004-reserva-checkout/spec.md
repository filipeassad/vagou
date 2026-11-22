# 004 — Busca, reserva e checkout

## Problema

O morador que precisa de vaga extra (visita, obra, segundo carro) hoje pede no
WhatsApp, espera respostas, negocia valor e paga por fora, com constrangimento e
sem garantia de que a vaga estará livre. É o fluxo que gera a receita do produto.

## Objetivos

- O locatário encontra uma vaga livre no intervalo exato que precisa e paga em
  poucos toques, por Pix ou cartão.
- Nunca duas reservas ocupam a mesma vaga ao mesmo tempo (princípio IV).
- A reserva só é confirmada quando o pagamento é confirmado pelo gateway (princípio III).

## Fora do escopo

- Passe digital e portaria (spec 005).
- Cancelamento e estorno (spec 006).
- Avaliações entre moradores.
- Chat entre locador e locatário.
- Aprovação da reserva pelo locador (a reserva é automática).
- Parcelamento no cartão.

## Requisitos

### Busca

1. O locatário DEVE informar data/hora de início e fim para buscar, sempre em
   **hora cheia** (spec 002, req. 12).
2. O início da reserva DEVE ser pelo menos **1 hora** depois do momento da
   reserva. O fim DEVE respeitar a duração mínima do condomínio (spec 002, req. 1).
   Não há antecedência máxima: o locatário pode reservar qualquer data futura em
   que o locador tenha aberto disponibilidade.
3. O sistema DEVE listar apenas vagas do mesmo condomínio, livres em todo o
   intervalo solicitado, considerando disponibilidade, bloqueios e reservas
   existentes (pagas ou pendentes) e a preferência de renovação de mensalidades
   (spec 002, req. 19).
4. O locatário DEVE poder filtrar por porte e diferenciais.
5. Para cada vaga, o sistema DEVE exibir o preço total do intervalo antes da reserva.
6. O locatário NÃO DEVE ver as próprias vagas na busca.

### Preço

7. O locatário DEVE escolher **como** quer reservar, entre as opções que a vaga oferece:
   - **avulso (por hora):** preço = horas × preço da hora da vaga;
   - **diárias:** preço = número de diárias × preço da diária (ex.: 3 diárias de
     R$ 50,00 = R$ 150,00);
   - **pacote de fim de semana:** preço do pacote × número de fins de semana;
   - **mensalidade:** preço da mensalidade (pré-paga ou recorrente, spec 002).

   O sistema DEVE mostrar o total de cada opção disponível para o intervalo
   escolhido, para o locatário comparar. Os pacotes existem para o locador poder
   oferecer um valor menor que o avulso.
8. SE o total ficar abaixo do valor mínimo por reserva da plataforma (spec 002,
   req. 17), ENTÃO o sistema DEVE informar o mínimo e não permitir a reserva.

### Reserva

9. O locatário DEVE informar placa, modelo e cor do veículo e se ele é seu ou de
   um visitante (com nome do visitante, se aplicável).
10. O sistema DEVE validar o formato da placa (padrão antigo e Mercosul).
11. O locatário DEVE aceitar o Termo de Responsabilidade (multas internas, danos,
    cobrança por atraso) antes de pagar; o aceite DEVE ser registrado com a versão do termo.
12. A reserva é **automática**: o locador não precisa aprovar.
13. QUANDO o locatário confirmar a reserva, o sistema DEVE bloquear o intervalo da
    vaga como "pendente de pagamento".
14. SE outra pessoa já tiver reservado (ou estiver pagando) o mesmo intervalo,
    ENTÃO o sistema DEVE recusar a reserva e sugerir voltar à busca.

### Pagamento

15. O locatário DEVE poder pagar por **Pix** (QR Code e Copia e Cola) ou **cartão
    de crédito** (à vista).
16. A cobrança DEVE ter o split definido na própria cobrança: 85% do preço para o
    locador e 15% para a plataforma (spec 003, req. 9).
17. A **taxa do gateway** do meio de pagamento escolhido DEVE ser somada ao preço
    e exibida **separada** antes do pagamento (spec 003, req. 10). Ao trocar de
    Pix para cartão, o total DEVE ser recalculado na tela.
18. Dados do cartão NÃO DEVEM passar pelo servidor da plataforma (princípio VI).
19. QUANDO o gateway confirmar o pagamento, a reserva DEVE passar para "confirmada"
    e o locatário, o locador e a portaria DEVEM ser notificados.
20. A tela de pagamento DEVE atualizar sozinha quando o pagamento for confirmado,
    sem o usuário recarregar.
21. SE o Pix não for pago em até **20 minutos**, ENTÃO a reserva DEVE expirar e o
    intervalo DEVE voltar a ficar disponível.
22. SE o cartão for recusado, ENTÃO o locatário DEVE ver o motivo e poder tentar
    outro cartão ou Pix, sem perder o intervalo enquanto a reserva estiver pendente.
23. SE o pagamento chegar depois da reserva expirar, ENTÃO o sistema DEVE confirmar
    a reserva se o intervalo ainda estiver livre, ou estornar integralmente se não estiver.
24. Uma reserva NÃO DEVE ser confirmada mais de uma vez, mesmo que a confirmação
    do gateway chegue repetida.

### Mensalidade

25. A mensalidade **pré-paga** DEVE ser paga de uma vez, por Pix ou cartão.
26. A mensalidade **recorrente** DEVE ser cobrada todo mês de forma automática.
    Os meios aceitos dependem do gateway (ver
    [discovery/gateway-pagarme.md](../../discovery/gateway-pagarme.md)); no
    mínimo, cartão de crédito.
27. SE a cobrança mensal recorrente falhar, ENTÃO o locatário e o locador DEVEM
    ser notificados, e a reserva DEVE ser encerrada (regras na spec 006).

### Contestação (chargeback)

28. SE um pagamento com cartão for contestado pelo locatário junto ao banco
    (chargeback), ENTÃO o valor perdido DEVE ser dividido entre locador e
    plataforma na proporção do split (85% / 15%), e os dois DEVEM ser notificados.

## Critérios de aceite

```
Cenário: reserva feliz com Pix
  Dado uma vaga livre sábado 10h–18h a R$ 10/hora e taxa do Pix de 0,99%
  Quando o locatário reserva esse intervalo, informa a placa ABC1D23 e escolhe Pix
  Então o checkout mostra R$ 80,00 + R$ 0,80 de taxa = R$ 80,80
  E, após o pagamento, a reserva fica "confirmada"
  E o locador recebe R$ 68,00 e a plataforma R$ 12,00 (a taxa vai para o gateway)
  E locatário, locador e portaria são notificados

Cenário: locatário escolhe entre avulso e diárias
  Dado uma vaga a R$ 5,00/hora e diária a R$ 40,00
  Quando o locatário busca de segunda 10h a quarta 10h (48 horas)
  Então o sistema mostra: avulso R$ 240,00 ou 2 diárias R$ 80,00
  E o locatário escolhe qual usar

Cenário: troca de meio de pagamento
  Dado o checkout de uma reserva de R$ 80,00
  Quando o locatário troca Pix por cartão
  Então a taxa e o total são recalculados com a taxa do cartão

Cenário: antecedência mínima
  Dado que agora são 14h10
  Quando o locatário tenta reservar a partir das 15h
  Então o sistema não permite (início mínimo às 16h)

Cenário: duas pessoas ao mesmo tempo
  Dado uma vaga livre sábado 10h–18h
  Quando dois locatários confirmam a reserva no mesmo instante
  Então exatamente uma reserva fica "pendente de pagamento"
  E a outra recebe a mensagem de vaga indisponível

Cenário: Pix não pago
  Dado uma reserva pendente com Pix
  Quando passam 20 minutos sem confirmação
  Então a reserva fica "expirada" e a vaga volta a aparecer na busca

Cenário: cartão recusado
  Dado uma reserva pendente
  Quando o cartão é recusado
  Então o locatário vê o motivo e pode pagar com outro cartão ou Pix

Cenário: confirmação duplicada
  Dado uma reserva já confirmada
  Quando o gateway envia a mesma confirmação de novo
  Então nada muda e nenhuma notificação nova é enviada
```

## Casos de borda

- Locador pausa a vaga enquanto um locatário está no checkout.
- Locador é removido do condomínio com reserva pendente.
- Pagamento com valor diferente do cobrado.
- Locatário fecha a aba antes de pagar e volta depois.
- Mesmo veículo com duas reservas sobrepostas em vagas diferentes.
- Contestação (chargeback) de pagamento com cartão depois que a reserva foi usada.
- Cartão aprovado depois de 20 minutos (ex.: análise antifraude demorada).

## Decisões

- **Cartão de crédito:** entra no MVP, à vista (req. 15).
- **Expiração do Pix:** 20 minutos (req. 21).
- **Antecedência mínima:** 1 hora (req. 2).
- **Antecedência máxima:** não existe; o limite é a disponibilidade aberta pelo
  locador (req. 2). O escrow de 24h continua valendo, mesmo para reservas
  distantes (constituição, princípio II).
- **Aprovação do locador:** não existe; a reserva é automática (req. 12).
- **Taxa do gateway:** aparece separada no total, paga pelo locatário (req. 17).
- **Cálculo do preço:** avulso = horas × preço da hora; pacotes (diária, fim de
  semana, mensalidade) = quantidade × preço do pacote definido pelo locador. O
  locatário escolhe a opção (req. 7). O preço da hora é obrigatório (spec 002, req. 13).
- **Chargeback no cartão:** o prejuízo é dividido entre locador e plataforma na
  mesma proporção do split, 85% e 15% (req. 28).

## Perguntas em aberto

Nenhuma.
