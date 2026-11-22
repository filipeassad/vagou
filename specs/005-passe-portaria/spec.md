# 005 — Passe digital e portaria

## Problema

A portaria precisa saber, rápido e sem ambiguidade, se um veículo pode entrar e
ocupar uma vaga específica. Hoje essa informação não existe ou chega por mensagem
informal, e o porteiro não tem como confirmar se um acordo entre vizinhos é real.
Também não existe registro de quando o veículo realmente entrou e saiu, o que
torna impossível comprovar um atraso.

## Objetivos

- A portaria valida um veículo em segundos, com informação sempre atualizada.
- Um passe cancelado ou estornado nunca é aceito (princípio V).
- A entrada e a saída reais do veículo ficam registradas, servindo de base para
  cobrança de atraso (spec 006).
- O porteiro vê só o necessário (princípio VI).

## Fora do escopo

- Leitura automática de placas (câmeras/LPR).
- Integração com cancela, tag ou sistema de portaria existente.
- Envio das reservas para a portaria por e-mail ou webhook (só o painel no MVP).
- Acesso individual por porteiro (um acesso da portaria por condomínio).

## Requisitos

### Passe

1. QUANDO uma reserva for confirmada, o sistema DEVE gerar um passe digital com:
   número da vaga, pavimento/setor, placa, modelo e cor, unidade do locatário,
   nome do visitante (se houver), início e horário limite de saída.
2. O passe DEVE ter um código/QR que leva à validação no servidor.
3. O passe DEVE mostrar o status atual (ainda não liberado, liberado, encerrado,
   cancelado) ao ser aberto, nunca um status gravado no momento da emissão.
4. O locatário DEVE poder compartilhar o passe com o visitante (ex.: link).
5. O passe compartilhado NÃO DEVE dar acesso à conta do locatário nem a outros dados.
6. Em mensalidades, o passe DEVE valer por todo o período pago. QUANDO uma
   mensalidade recorrente for encerrada por falha de pagamento (spec 004, req. 27),
   o passe DEVE passar a aparecer como inválido.

### Tolerâncias

7. O locador DEVE poder definir, por vaga, uma **tolerância de chegada
   antecipada**: quantos minutos antes do início o veículo pode entrar. Padrão:
   **15 minutos**.
8. O passe DEVE aparecer como "liberado" a partir de (início − tolerância de chegada).
9. O locador DEVE poder definir, por vaga, uma **tolerância de saída**: quantos
   minutos depois do horário limite a saída ainda não conta como atraso. Padrão:
   **15 minutos**.

### Painel da portaria

10. A portaria DEVE ter **um acesso por condomínio**, criado pelo síndico
   (spec 001, req. 4), usado por todos os porteiros e turnos.
11. O **síndico** DEVE poder ver o mesmo painel da portaria do seu condomínio.
12. O painel DEVE listar as reservas do dia (atuais e próximas), ordenadas por
    horário de início.
13. A portaria DEVE poder buscar por placa e ver se existe reserva válida naquele momento.
14. A portaria DEVE poder ler o QR do passe e ver o resultado: válido / inválido, e o motivo.
15. O painel NÃO DEVE exibir CPF, e-mail, telefone ou valores pagos.
16. QUANDO uma reserva for confirmada, cancelada ou estornada, o painel DEVE
    refletir a mudança sem ação manual.

### Entrada e saída (check-in / check-out)

17. A portaria DEVE registrar **toda** entrada (check-in) e **toda** saída
    (check-out) do veículo, com data e hora automáticas do momento do registro.
    Em mensalidades, isso inclui as entradas e saídas do dia a dia.
18. O sistema NÃO DEVE permitir registrar a entrada de um veículo cujo passe não
    esteja liberado; DEVE mostrar o motivo (ainda não liberado, encerrado, cancelado).
19. QUANDO a entrada for registrada, o locatário DEVE ser notificado.
20. O painel DEVE destacar veículos que entraram e ainda não saíram depois do
    horário limite de saída + tolerância de saída (**atraso**). O atraso é
    calculado pela saída registrada (regras de cobrança na spec 006). Em
    mensalidades, o atraso só é avaliado no fim do período.
21. O locatário DEVE poder marcar **"já saí"** no app. Essa marcação fica pendente
    até a portaria confirmar a saída.
22. ENQUANTO houver uma marcação "já saí" sem confirmação da portaria, o atraso
    NÃO DEVE ser cobrado automaticamente.
23. A portaria DEVE poder registrar uma **ocorrência** em uma reserva (ex.: vaga
    ocupada por outro carro, veículo não saiu, placa diferente), visível ao síndico.

## Critérios de aceite

```
Cenário: validação de passe válido
  Dado uma reserva confirmada hoje 10h–18h para a placa ABC1D23 na vaga 42
  Quando o porteiro busca ABC1D23 às 11h
  Então vê "VÁLIDO — vaga 42 até 18h, unidade 2-101"

Cenário: chegada antecipada dentro da tolerância
  Dado uma reserva às 10h numa vaga com tolerância de 15 minutos
  Quando o veículo chega às 9h50
  Então o passe aparece como "liberado" e a portaria registra a entrada

Cenário: chegada antes da tolerância
  Dado uma reserva às 10h numa vaga com tolerância de 15 minutos
  Quando o veículo chega às 9h30
  Então o passe aparece como "ainda não liberado — liberado às 9h45"
  E o sistema não permite registrar a entrada

Cenário: print de passe estornado
  Dado um passe de uma reserva que foi estornada
  Quando o porteiro lê o QR desse passe
  Então vê "INVÁLIDO — reserva cancelada"

Cenário: atraso
  Dado uma reserva até as 18h, com tolerância de saída de 15 minutos e entrada registrada
  Quando são 18h10 e não há saída registrada
  Então ainda não há atraso
  Quando são 18h30 e não há saída registrada
  Então o painel destaca o veículo como "em atraso há 15 min"

Cenário: locatário marca que saiu
  Dado um veículo em atraso
  Quando o locatário marca "já saí" no app
  Então o atraso não é cobrado automaticamente
  E a portaria vê o pedido para confirmar a saída

Cenário: síndico vê o painel
  Quando o síndico abre o painel da portaria
  Então vê as mesmas reservas e registros que a portaria

Cenário: privacidade
  Quando o porteiro abre qualquer reserva
  Então não vê CPF, telefone, e-mail ou valor pago
```

## Casos de borda

- Placa digitada errada pelo locatário (visitante chega com outra placa).
- Internet da portaria cai: como validar e registrar entrada/saída?
- Veículo sai em horário sem porteiro (prédio sem portaria 24h): coberto pelo
  "já saí" do locatário, confirmado depois.
- Locatário marca "já saí" mas o carro continua na vaga: a portaria não confirma
  e registra ocorrência.
- Vários porteiros usam o mesmo acesso: não dá para saber quem registrou cada evento.
- Veículo de outra reserva ainda está na vaga quando o próximo locatário chega.

## Decisões

- **Entrada e saída reais:** registradas pela portaria, todas as vezes, inclusive
  em mensalidades; base para o atraso (req. 17–22).
- **Canais para a portaria:** só o painel no MVP, sem e-mail/webhook.
- **Tolerâncias:** de chegada antecipada e de saída, definidas pelo locador por
  vaga, com padrão de 15 minutos cada (req. 7–9).
- **Atraso em mensalidade:** avaliado só no fim do período (req. 20).
- **Saída sem registro:** o locatário marca "já saí"; sem confirmação da portaria,
  o atraso não é cobrado automaticamente (req. 21–22).
- **Síndico:** vê o painel da portaria (req. 11).
- **Login da portaria:** um acesso por condomínio, compartilhado pelos porteiros (req. 10).

## Perguntas em aberto

Nenhuma.
