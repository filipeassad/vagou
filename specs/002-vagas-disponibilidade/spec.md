# 002 — Cadastro de vagas e disponibilidade

## Problema

Moradores deixam vagas ociosas em horário comercial ou viagens, mas não têm como
divulgar de forma organizada quando a vaga está livre e quanto custa. No WhatsApp,
a informação se perde e não há controle de conflitos.

## Objetivos

- O locador cadastra sua vaga uma vez e define quando ela fica disponível e por quanto.
- Só vagas aprovadas pelo síndico são anunciadas, evitando que alguém anuncie uma
  vaga que não é sua.
- A disponibilidade cadastrada é a base confiável para a busca (spec 004).

## Fora do escopo

- Reserva e pagamento (spec 004).
- Fotos da vaga e mapa da garagem.
- Preço dinâmico/sugerido automaticamente.
- Verificação física da vaga (a aprovação do síndico substitui essa verificação).

## Requisitos

### Configurações do condomínio (síndico)

1. O síndico DEVE poder definir a **duração mínima** de uma reserva por hora no
   condomínio. O padrão é **1 hora**.
2. O síndico PODE definir um **preço mínimo** por modalidade (hora, diária, fim de
   semana, mensalidade) no condomínio. Não existe preço máximo definido pelo síndico.
3. O síndico DEVE poder definir a **duração máxima** de uma mensalidade recorrente
   no condomínio. O padrão da plataforma é **6 meses**.

### Cadastro e aprovação da vaga

4. O morador aprovado **com permissão de anunciar** (spec 001, req. 17) DEVE poder
   cadastrar uma ou mais vagas com: identificação (número), pavimento/setor, porte
   suportado (compacto, padrão, SUV/picape), diferenciais (livre/não presa,
   próxima ao elevador, carregador elétrico) e as **tolerâncias de chegada
   antecipada e de saída** em minutos, com padrão de 15 minutos (spec 005, req. 7 e 9).
5. A identificação da vaga DEVE ser única dentro do condomínio.
6. QUANDO uma vaga for cadastrada, ela DEVE ficar "pendente" e o síndico DEVE ser
   notificado para aprová-la.
7. QUANDO o síndico aprovar a vaga, o locador DEVE ser notificado. QUANDO recusar,
   o locador DEVE ser notificado com o motivo e poder corrigir e reenviar.
   - Vaga cadastrada pelo **próprio síndico** é aprovada automaticamente.
   - QUANDO o locador alterar dados de uma vaga aprovada (número, pavimento, porte,
     diferenciais), ela DEVE voltar para "pendente" e passar de novo pela aprovação.
8. ENQUANTO a vaga não estiver aprovada, ela NÃO DEVE aparecer na busca.

### Disponibilidade

9. O locador DEVE poder definir janelas recorrentes de disponibilidade por dia da
   semana e horário (ex.: seg–sex, 08h–18h).
10. O locador DEVE poder bloquear datas/intervalos específicos e abrir
   disponibilidades avulsas fora da recorrência.
11. SE o locador tentar bloquear ou remover um intervalo que já tem reserva paga,
    ENTÃO o sistema DEVE impedir e informar a reserva existente (cancelamento é
    tratado na spec 006).
12. Todos os horários DEVEM ser exibidos e interpretados no fuso do condomínio.
    Disponibilidades e reservas por hora DEVEM começar e terminar em **hora cheia**
    (ex.: 09h, 10h; não 09h30).

### Preços

13. O locador DEVE definir o preço por **hora** (obrigatório: é o preço do
    avulso) e PODE definir pacotes de **diária**, **fim de semana** e
    **mensalidade**, normalmente com valor menor que o avulso. O locatário escolhe
    entre avulso e pacotes na reserva (spec 004, req. 7).
14. Definições das modalidades:
    - **Hora:** cobrada por hora, respeitando a duração mínima do condomínio (req. 1).
    - **Diária:** 24 horas a partir do início da reserva.
    - **Pacote de fim de semana:** de sexta às 18h até domingo às 23h59.
    - **Mensalidade:** pode ser oferecida de duas formas (ver req. 15).
15. A mensalidade PODE ser oferecida pelo locador como pré-paga, recorrente ou
    as duas; o locatário escolhe entre as opções oferecidas:
    - **pré-paga:** 30 dias pagos de uma vez; a reserva termina ao fim dos 30 dias; ou
    - **recorrente:** cobrada todo mês; a reserva continua enquanto os pagamentos
      forem confirmados, até a **duração máxima** do condomínio (req. 3). SE um
      pagamento recorrente falhar, ENTÃO a reserva DEVE ser encerrada (regras de
      cobrança na spec 004 e de encerramento na spec 006).
16. O sistema NÃO DEVE aceitar preço abaixo do mínimo definido pelo síndico (req. 2).
17. O valor total de qualquer reserva NÃO DEVE ser menor que o **valor mínimo por
    reserva da plataforma** (**R$ 20,00**), independente do síndico, para que a taxa fixa do
    gateway não consuma a comissão. SE o locatário escolher um intervalo cujo total
    fique abaixo desse valor, ENTÃO o sistema DEVE informar o mínimo.
18. ENQUANTO a vaga tiver reservas futuras, pendentes ou em andamento, o locador
    NÃO DEVE poder alterar os preços. Ao fim da duração máxima de uma mensalidade
    recorrente, o locador PODE alterar o preço.
19. QUANDO uma mensalidade recorrente estiver chegando à duração máxima:
    - **15 dias antes** do fim, o locador DEVE ser avisado para decidir se volta a
      oferecer a vaga e, se sim, se mantém ou altera o preço;
    - SE o locador não oferecer a vaga novamente, ENTÃO a mensalidade DEVE
      terminar na data final, sem renovação;
    - SE o locador oferecer a vaga novamente, ENTÃO o locatário atual DEVE ter
      **preferência**: recebe a oferta **10 dias antes** do fim, com o preço
      vigente, e tem **5 dias** para aceitar;
    - ENQUANTO a oferta estiver aberta, a vaga NÃO DEVE ser oferecida a outros
      moradores para o período seguinte;
    - SE o locatário recusar ou não responder em 5 dias, ENTÃO a vaga DEVE voltar
      para a busca a partir do fim da mensalidade.

### Visibilidade e gestão

20. Uma vaga só DEVE aparecer na busca quando estiver aprovada pelo síndico, tiver
    disponibilidade, pelo menos um preço, o locador tiver permissão de anunciar e
    o onboarding financeiro do locador estiver concluído (spec 003).
21. O locador DEVE poder pausar ou excluir uma vaga.
22. O sistema DEVE exibir ao locador as reservas futuras de cada vaga.
23. QUANDO o locador perder a permissão de anunciar ou for removido do condomínio
    (spec 001), as vagas dele DEVEM deixar de aparecer na busca.

## Critérios de aceite

```
Cenário: vaga precisa de aprovação
  Dado um morador com permissão de anunciar
  Quando ele cadastra a vaga 42
  Então a vaga fica "pendente" e o síndico é notificado
  E a vaga não aparece na busca até ser aprovada

Cenário: disponibilidade recorrente
  Dado uma vaga aprovada com janela seg–sex 08h–18h
  Quando um locatário busca terça das 09h às 12h
  Então a vaga aparece
  Quando busca terça das 17h às 19h
  Então a vaga não aparece

Cenário: duração mínima
  Dado um condomínio com duração mínima de 2 horas
  Quando o locatário busca uma vaga por 1 hora
  Então o sistema informa que a reserva mínima é de 2 horas

Cenário: preço abaixo do mínimo
  Dado um condomínio com preço mínimo de R$ 5,00 por hora
  Quando o locador tenta definir R$ 3,00 por hora
  Então o sistema recusa e informa o mínimo

Cenário: alterar preço com reserva futura
  Dado uma vaga com uma reserva paga para a próxima semana
  Quando o locador tenta alterar o preço da diária
  Então o sistema recusa e informa a reserva existente

Cenário: bloqueio sobre reserva existente
  Dado uma vaga com reserva paga na sexta das 10h às 14h
  Quando o locador tenta bloquear a sexta inteira
  Então o bloqueio é recusado e a reserva é exibida

Cenário: alteração volta para aprovação
  Dado uma vaga aprovada
  Quando o locador muda o porte de "padrão" para "SUV/picape"
  Então a vaga volta para "pendente" e sai da busca até o síndico aprovar

Cenário: vaga do síndico
  Quando o síndico cadastra a própria vaga
  Então ela já fica aprovada

Cenário: reserva abaixo do valor mínimo da plataforma
  Dado o valor mínimo por reserva da plataforma de R$ 20,00
  E uma vaga a R$ 8,00 por hora
  Quando o locatário escolhe 2 horas (total R$ 16,00)
  Então o sistema informa que o valor mínimo por reserva é R$ 20,00

Cenário: horário quebrado
  Quando o locatário tenta reservar das 09h30 às 11h
  Então o sistema só permite início e fim em hora cheia

Cenário: preferência na renovação
  Dado uma mensalidade recorrente que chega a 6 meses (duração máxima)
  Quando o locador mantém ou altera o preço
  Então o locatário atual recebe a oferta de renovação antes de qualquer outro morador
  E, se ele recusar ou não responder no prazo, a vaga volta para a busca

Cenário: vaga incompleta não aparece
  Dado uma vaga aprovada com disponibilidade mas sem onboarding financeiro do locador
  Então ela não aparece na busca de nenhum morador
```

## Casos de borda

- Janela recorrente que atravessa a meia-noite (ex.: 22h–06h).
- Feriados e horário de verão (se voltar a existir).
- Duas vagas cadastradas com o mesmo número por moradores diferentes (o síndico
  decide na aprovação).
- Vaga presa (depende de outra vaga para sair): informação crítica para o locatário.
- Síndico aumenta o preço mínimo e vagas já anunciadas ficam abaixo dele.
- Síndico aumenta a duração mínima com reservas já feitas abaixo dela.
- Locador não responde ao aviso de 15 dias (sugestão de tratamento: considerar
  que não vai oferecer de novo, e a mensalidade termina).
- Síndico reduz a duração máxima com mensalidades recorrentes em andamento.

## Decisões

- **Duração mínima:** 1 hora por padrão, configurável pelo síndico (req. 1).
- **Horários:** só hora cheia por enquanto (req. 12).
- **Diária:** 24 horas a partir do início (req. 14).
- **Fim de semana:** sexta 18h até domingo 23h59 (req. 14).
- **Mensalidade:** o locador oferece pré-paga, recorrente ou as duas, e o
  locatário escolhe. A recorrente tem duração máxima definida pelo síndico
  (padrão de **6 meses**, a confirmar com os sócios); falha no pagamento encerra
  a reserva (req. 3 e 15).
- **Fim da duração máxima:** o locador decide se volta a oferecer a vaga. Se
  oferecer, o locatário atual tem preferência: oferta 10 dias antes do fim e 5
  dias para aceitar; o locador é avisado 15 dias antes (req. 19).
- **Preço mínimo/máximo:** o síndico pode definir o mínimo por modalidade; o
  máximo é livre para o locador (req. 2 e 16).
- **Valor mínimo por reserva da plataforma:** existe, para a taxa fixa do gateway
  não consumir a comissão: **R$ 20,00** (req. 17). Funciona mesmo se a
  plataforma absorver a taxa do gateway (decisão da spec 003).
- **Alteração de preço:** não é permitida enquanto houver reservas; ao fim da
  duração máxima da recorrente, o locador pode alterar (req. 18).
- **Vaga de outra pessoa:** o síndico aprova cada vaga antes de ela ser
  anunciada; vaga do próprio síndico é aprovada automaticamente (req. 6–8).
- **Alteração de vaga aprovada:** volta para aprovação do síndico (req. 7).

## Perguntas em aberto

Nenhuma.
