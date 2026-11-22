# 001 — Onboarding e controle de acesso

## Problema

O produto só é legal se for usado exclusivamente por moradores do mesmo
condomínio (Lei 12.607/2012). Ao mesmo tempo, a adoção depende de fricção zero:
o morador lê um QR Code no elevador ou recebe um convite do síndico e precisa
conseguir entrar sem baixar app. Hoje não existe forma de garantir que quem entra
é de fato morador daquela unidade.

## Objetivos

- Um morador se cadastra em poucos minutos, pelo QR Code do condomínio ou por um
  convite do síndico.
- Ninguém sem vínculo aprovado consegue anunciar ou reservar vagas.
- O síndico controla quem entra no seu condomínio e quem pode anunciar.
- Cada perfil (admin, síndico, morador, portaria) vê apenas o que lhe cabe.

## Fora do escopo

- App nativo nas lojas.
- Integração com sistemas de administradoras ou de portaria existentes.
- Síndico se cadastrar sozinho no produto (self-service): no MVP, o condomínio e
  o síndico são cadastrados pela plataforma.
- Delegação da aprovação para subsíndico ou administradora.
- Dados financeiros do morador (ver spec 003).

## Perfis

- **Admin (plataforma):** cadastra condomínios e seus síndicos.
- **Síndico:** mantém os dados do condomínio, convida, aprova, recusa e remove
  moradores, define quem pode anunciar. Também aprova vagas e define duração
  mínima e preço mínimo do condomínio (spec 002), confirma reclamações de vaga
  ocupada e define o multiplicador de atraso (spec 006). Também é morador.
- **Morador:** proprietário ou inquilino de uma unidade. Pode ser locador,
  locatário ou ambos.
- **Portaria:** acesso operacional ao painel de validação (spec 005). Não reserva
  nem anuncia.

## Requisitos

### Condomínio e síndico

1. O admin DEVE poder cadastrar um condomínio e o seu síndico. O síndico DEVE
   receber um acesso para começar a gerenciar o condomínio.
2. O síndico DEVE poder manter os dados do condomínio: nome, endereço, blocos/torres
   e unidades.
3. O síndico DEVE poder configurar se **inquilinos** podem anunciar vagas no condomínio.
4. A portaria DEVE ter um acesso próprio por condomínio, separado das contas de
   moradores, criado pelo síndico.
5. O papel de síndico DEVE poder ser passado para outro morador do condomínio
   tanto pelo admin quanto pelo síndico atual. QUANDO isso acontecer, o síndico
   anterior DEVE perder as permissões de síndico e continuar como morador.

### Cadastro pelo QR Code (aberto, com aprovação)

6. Cada condomínio DEVE ter um link/QR Code exclusivo que leva ao cadastro já
   associado àquele condomínio.
7. QUANDO alguém se cadastrar pelo QR Code, o sistema DEVE pedir nome, e-mail,
   telefone, senha, bloco/torre, unidade e se é proprietário ou inquilino. O CPF
   NÃO é pedido no cadastro; só no onboarding financeiro de quem for anunciar
   vagas (spec 003, princípio VI).
8. O sistema DEVE oferecer apenas os blocos/torres e unidades cadastrados para
   aquele condomínio.
9. QUANDO um cadastro pelo QR Code for concluído, o vínculo DEVE ficar "pendente"
   e o síndico DEVE ser notificado.

### Cadastro por convite (pré-validado)

10. O síndico DEVE poder gerar um convite **individual** para uma unidade
    específica: cada convite cadastra **uma única pessoa** e deixa de valer depois
    de usado. Para mais de um morador na mesma unidade, o síndico gera um convite
    para cada um (ou eles usam o QR Code, com aprovação).
11. O síndico DEVE poder entregar o convite de duas formas: compartilhando ele
    mesmo (ex.: botão que abre o WhatsApp do síndico com a mensagem pronta) ou
    pedindo que a plataforma envie por e-mail ou WhatsApp ao condômino.
12. QUANDO o condômino usar um convite válido, o cadastro DEVE abrir já associado
    ao condomínio e à unidade, e o vínculo DEVE ficar aprovado sem passar pela
    aprovação do síndico.
13. Todo convite DEVE ter validade. O padrão é de **7 dias**, e o síndico PODE
    alterar esse prazo para o seu condomínio.
14. O síndico DEVE poder revogar um convite ainda não usado.

### Aprovação e permissões

15. ENQUANTO o vínculo estiver pendente ou recusado, o morador NÃO DEVE conseguir
    ver vagas, anunciar ou reservar.
16. QUANDO o síndico aprovar um vínculo, o morador DEVE ser notificado e passar a
    ter acesso completo.
17. Ao aprovar um morador (ou ao gerar o convite), o síndico DEVE definir se ele
    pode anunciar vagas, respeitando a configuração de inquilinos (req. 3).
18. QUANDO o síndico recusar um vínculo, o morador DEVE ser notificado com a
    possibilidade de corrigir os dados e reenviar.
19. O sistema DEVE permitir mais de um morador vinculado à mesma unidade.

### Login e sessão

20. O morador DEVE entrar com **e-mail** e senha, e DEVE continuar logado
    no aparelho sem digitar a senha a cada acesso (ver
    [discovery/sessao-jwt.md](../../discovery/sessao-jwt.md)).
21. QUANDO o morador esquecer a senha, o sistema DEVE permitir redefini-la por um
    link ou código enviado ao e-mail cadastrado.
22. SE houver muitas tentativas de login erradas para a mesma conta, ENTÃO o
    sistema DEVE bloquear temporariamente novas tentativas.
23. O e-mail DEVE ser único no sistema (uma conta por pessoa).

### Remoção e isolamento

24. QUANDO o síndico remover um morador (ex.: mudou-se), o morador DEVE perder o
    acesso imediatamente e suas vagas DEVEM deixar de aparecer na busca.
25. QUANDO um morador for removido, as reservas futuras dele (como locador ou
    locatário) DEVEM ser canceladas, e as que já foram pagas DEVEM ser estornadas
    (regras de estorno na spec 006).
26. Um usuário NÃO DEVE ver nenhum dado de outro condomínio.

## Critérios de aceite

```
Cenário: admin cadastra condomínio e síndico
  Dado que o admin cadastra o "Residencial A" e a síndica Maria
  Então Maria recebe acesso e consegue cadastrar blocos e unidades

Cenário: cadastro pelo QR Code
  Dado o QR Code do condomínio "Residencial A"
  Quando um morador abre o link e preenche bloco 2, unidade 101
  Então o vínculo fica "pendente"
  E o síndico do "Residencial A" recebe uma notificação
  E o morador vê a tela "aguardando aprovação", sem acesso a vagas

Cenário: cadastro por convite
  Dado um convite do síndico para o bloco 2, unidade 101 do "Residencial A"
  Quando o condômino abre o convite e completa o cadastro
  Então a conta é criada já vinculada ao bloco 2, unidade 101
  E o vínculo já está aprovado, sem passar pelo síndico

Cenário: convite já usado
  Dado um convite individual que já foi usado por um condômino
  Quando outra pessoa tenta usar o mesmo convite
  Então o cadastro é recusado

Cenário: convite expirado ou revogado
  Dado um convite que passou da validade (7 dias por padrão) ou foi revogado
  Quando o condômino tenta usá-lo
  Então o cadastro é recusado com a orientação de pedir um novo convite ao síndico

Cenário: inquilino em condomínio que não permite anúncio por inquilinos
  Dado que o "Residencial A" não permite inquilinos anunciarem
  Quando o síndico aprova um inquilino
  Então o sistema não permite marcar esse morador como "pode anunciar"

Cenário: troca de síndico
  Dado que Maria é síndica do "Residencial A" e João é morador
  Quando Maria (ou o admin) passa o papel de síndico para João
  Então João passa a ter as permissões de síndico
  E Maria continua como moradora, sem as permissões de síndico

Cenário: isolamento entre condomínios
  Dado um morador aprovado no "Residencial A"
  Quando ele tenta acessar uma vaga do "Residencial B" (ex.: alterando a URL)
  Então o acesso é negado e nenhum dado do "Residencial B" é exibido

Cenário: remoção de morador
  Dado um morador aprovado com uma vaga anunciada e uma reserva futura paga
  Quando o síndico o remove
  Então o próximo acesso dele é bloqueado
  E a vaga dele não aparece mais na busca
  E a reserva futura é cancelada com estorno

Cenário: recuperação de senha
  Dado um morador que esqueceu a senha
  Quando ele pede para redefinir informando o e-mail cadastrado
  Então recebe no e-mail um link/código de uso único e com validade
  E a resposta da tela é a mesma se o e-mail não existir
```

## Casos de borda

- Síndico atual sai do condomínio sem passar o papel adiante: o admin faz a troca.
- Condomínio sem síndico ativo no app: cadastros pelo QR Code ficam pendentes para sempre.
- Mesma pessoa mora em (ou é dona de unidades em) dois condomínios diferentes,
  com o mesmo e-mail.
- Inquilino e proprietário da mesma unidade querem anunciar a mesma vaga.
- QR Code fotografado e compartilhado fora do condomínio: o link sozinho não dá
  acesso, porque o cadastro fica pendente.
- Convite encaminhado para outra pessoa antes de ser usado: quem usar primeiro
  entra aprovado na unidade. O síndico pode revogar e remover.
- Condômino que perdeu o convite ou não recebeu o e-mail/WhatsApp: síndico revoga
  e gera outro.
- Síndico altera a configuração de inquilinos com inquilinos que já têm vagas anunciadas.
- Síndico remove uma unidade que tem moradores vinculados.

## Decisões

- **Como o vínculo é validado:** das duas formas do PRD. Pelo QR Code, com
  aprovação manual do síndico; por convite, já pré-validado (req. 6–14).
- **Quem pode anunciar:** o síndico define por morador. A regra para inquilinos é
  configurável por condomínio, porque varia conforme a convenção (req. 3 e 17).
- **Quem cria o condomínio:** o admin da plataforma cadastra o condomínio e o
  síndico. O síndico mantém os dados depois. Síndico se cadastrar sozinho fica
  fora do MVP (req. 1–2).
- **Troca de síndico:** pode ser feita pelo admin ou pelo síndico atual (req. 5).
- **Delegação da aprovação:** não no MVP.
- **Reservas de morador removido:** canceladas; as pagas são estornadas (req. 25).
- **Envio do convite:** o síndico escolhe entre compartilhar ele mesmo ou pedir
  que a plataforma envie por e-mail ou WhatsApp (req. 11). Ferramentas de envio
  no [discovery](../../discovery/login-e-cadastro.md).
- **QR Code do elevador:** continua existindo, e todo cadastro por ele passa pela
  aprovação do síndico (req. 6–9).
- **Formato do convite:** individual, de uso único, para uma unidade (req. 10).
- **Validade do convite:** 7 dias por padrão, alterável pelo síndico (req. 13).
- **Login:** só e-mail e senha. O CPF fica restrito ao onboarding financeiro do
  locador, como manda o princípio VI (req. 7 e 20).

## Perguntas em aberto

Nenhuma.
