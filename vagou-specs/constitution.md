# Constituição do Vagou

> Princípios inegociáveis que toda spec, plano e tarefa DEVEM respeitar.
> Base: PRD v1.1 (aluguel interno de vagas em condomínios, split de 15%).
> Palavras-chave: **DEVE / NÃO DEVE** = obrigatório (violar exige justificativa
> explícita no plano). **DEVERIA** = recomendado. **(INEGOCIÁVEL)** = sem exceção.

## Princípios

### I. Cada condomínio é um mundo fechado (INEGOCIÁVEL)

Todo dado de negócio (vaga, reserva, morador, passe, pagamento) DEVE pertencer a
um `condominio_id`, e toda leitura ou escrita DEVE ser filtrada por ele no
servidor, nunca só no front-end. Só moradores com vínculo aprovado (condomínio +
bloco/torre + unidade) PODEM anunciar ou reservar vagas. NÃO DEVE existir
listagem, busca ou reserva entre condomínios diferentes, nem acesso de pessoas
sem vínculo (o visitante só aparece como placa/modelo/cor informados pelo morador).
**Por quê:** é a base jurídica do produto. A Lei 12.607/2012 proíbe alugar vaga a
estranhos ao condomínio; um vazamento entre condomínios ou um usuário sem vínculo
reservando transforma o produto em algo ilegal e expõe dados de outros prédios.

### II. O dinheiro não passa pela plataforma (INEGOCIÁVEL)

Todo pagamento DEVE ser dividido na origem pelo split nativo do gateway: 85% para
a subconta do locador e 15% para a plataforma. A plataforma NÃO DEVE receber o
valor integral nem fazer repasses manuais. O saque do locador DEVE ficar retido
(escrow) até 24h após o início da reserva, e estornos DEVEM ser feitos pela API
do gateway, revertendo o split.
**Por quê:** se o valor integral entrar no CNPJ da plataforma, ela é tributada
sobre 100% do GMV em vez de 15% da comissão, o que inviabiliza o negócio. O escrow
é o que permite estornar quando a vaga estiver ocupada ou houver desistência.

### III. Pagamento só é confirmado por webhook verificado e idempotente (INEGOCIÁVEL)

Uma reserva só DEVE passar para "paga" ao receber o webhook do gateway com
assinatura/token validado. O retorno do navegador (redirect, polling do cliente)
NÃO DEVE confirmar pagamento. O identificador da transação do gateway DEVE ser
chave única no banco, e reprocessar o mesmo evento DEVE produzir o mesmo
resultado (sem passe duplicado, sem notificação duplicada à portaria).
**Por quê:** gateways reenviam webhooks e o cliente pode forjar ou repetir um
retorno. Confirmar duas vezes ou confirmar sem pagamento gera passe válido sem
dinheiro ou cobrança/estorno em duplicidade.

### IV. Nunca duas reservas na mesma vaga ao mesmo tempo

A impossibilidade de sobreposição de reservas ativas (pendentes de pagamento ou
pagas) na mesma vaga DEVE ser garantida pelo banco de dados (constraint de
exclusão ou transação com lock), não apenas por uma checagem na aplicação.
Reservas pendentes DEVEM expirar automaticamente se o Pix não for pago no prazo,
liberando o horário. A busca DEVE mostrar só vagas livres no intervalo exato,
respeitando a disponibilidade recorrente e os bloqueios do locador.
**Por quê:** double booking significa dois carros para uma vaga, conflito na
garagem e estorno. A meta do MVP é menos de 2% de transações com disputa, e
checagem só na aplicação falha com duas requisições simultâneas.

### V. O passe digital reflete o estado real da reserva

O passe DEVE conter número da vaga, placa, modelo e cor do veículo, morador
responsável (unidade) e horário de início e de saída. A validação pela portaria
DEVE consultar o estado atual no servidor: reserva cancelada, estornada ou
expirada DEVE aparecer como inválida, mesmo que o morador tenha um print do passe.
Toda reserva paga DEVE gerar notificação para a portaria.
**Por quê:** a portaria é quem impede o uso indevido. Um passe estático (imagem,
PDF sem verificação) continua "válido" depois de um estorno e vira fonte de disputa.

### VI. Dados pessoais mínimos e protegidos (LGPD)

Só DEVEM ser coletados os dados exigidos pelo fluxo (CPF, chave Pix e e-mail para
a subconta; placa/modelo/cor para o passe). CPF, chave Pix, tokens e dados de
cartão NÃO DEVEM aparecer em logs, URLs ou mensagens de erro. Dados de cartão NÃO
DEVEM tocar o servidor da plataforma (usar checkout/tokenização do gateway). Cada
perfil DEVE ver só o necessário: a portaria vê placa, vaga, unidade e horário;
não vê CPF nem valores.
**Por quê:** o produto lida com dados financeiros e de localização de vizinhos. Um
vazamento quebra a confiança do síndico, que é quem autoriza o produto no prédio.

### VII. Regras de dinheiro e agenda têm teste automatizado

Toda regra nova ou alterada de cálculo de preço (hora, diária, fim de semana,
mês), split, taxa do gateway, estorno, cobrança por atraso, disponibilidade e
conflito de horário DEVE ter teste automatizado que falha se a regra for quebrada.
**Por quê:** são as regras em que um erro custa dinheiro real ou gera conflito
físico na garagem, e são as mais fáceis de quebrar sem perceber (fuso, virada de
dia, arredondamento).

### VIII. Operação enxuta: cabe em US$ 20/mês

Todo componente novo de infraestrutura (serviço pago, fila, cache, banco extra,
worker dedicado) DEVE ser justificado no plano com seu custo mensal estimado. A
preferência é por serviços gerenciados com plano gratuito ou de baixo custo e por
resolver no banco/aplicação existentes antes de adicionar peças.
**Por quê:** o modelo é solo founder/bootstrap. O break-even no mês 3 depende de
custo fixo baixo, e cada peça extra é mais uma coisa para um dev sozinho manter.

### IX. A API é o produto; os clientes são substituíveis

Toda regra de negócio, validação, cálculo de preço e autorização DEVE estar na
API. Os clientes (o web app atual, e futuros fronts ou app mobile) apenas exibem
e coletam dados e NÃO DEVEM ser a única barreira de nenhuma regra. A API NÃO
DEVE depender de nada específico do cliente web (ex.: autenticação que só
funciona em navegador, respostas em HTML). A API DEVE ter um contrato
documentado e versionado; mudanças incompatíveis DEVEM gerar uma nova versão,
sem quebrar clientes existentes.
**Por quê:** a API será reutilizada por outros fronts e por um app mobile. Uma
regra que só existe no front precisa ser reescrita em cada cliente e pode ser
contornada chamando a API direto. App mobile publicado na loja não atualiza na
hora, então uma mudança incompatível na API quebra usuários em produção.

## Ecossistema

Um único repositório git (monorepo), com um projeto por pasta:

| Pasta         | Conteúdo                                                    | Dono              |
| ------------- | ----------------------------------------------------------- | ----------------- |
| `vagou-specs` | Esta constituição, PRD e specs de feature (o quê e por quê) | Produto           |
| `vagou-api`   | API, banco, contrato da API, planos e tarefas do back-end   | Time de back-end  |
| `vagou-web`   | Web App, planos e tarefas do front-end                      | Time de front-end |

- Os projetos ficam lado a lado na raiz do repositório; os `CLAUDE.md` de
  `vagou-api` e `vagou-web` importam esta constituição por caminho relativo
- Cada projeto é instalado, testado, versionado e publicado de forma
  independente, mesmo estando no mesmo repositório. Um projeto NÃO DEVE importar
  código de outro: a API e os clientes só se falam pelo contrato da API
  (princípio IX). A stack de cada projeto é decidida e registrada no `CLAUDE.md`
  do próprio projeto, desde que respeite os princípios e as restrições abaixo
- Novos clientes (ex.: app mobile) DEVEM ser novas pastas do repositório que
  seguem as mesmas specs e consomem o mesmo contrato da API

## Restrições técnicas (valem para todos os projetos)

- O Web App é responsivo e mobile-first, acessado por link/QR Code. O painel da
  portaria e do síndico são telas do Web App. Sem app nativo nas lojas no MVP,
  mas a API DEVE estar pronta para recebê-lo (princípio IX)
- A API DEVE usar um banco capaz de impedir reservas sobrepostas por constraint
  (princípio IV). Decisão atual: PostgreSQL
- Webhooks do gateway são recebidos pela API, nunca pelo front-end
- Valores monetários DEVEM ser trafegados e armazenados como **inteiros em
  centavos** (BRL). Nunca `float`. A regra de arredondamento do split DEVE ser
  única, documentada e implementada só na API
- Datas DEVEM ser armazenadas e trafegadas em UTC (ISO 8601) e exibidas no fuso
  do condomínio (padrão `America/Sao_Paulo`)
- Gateway com split nativo e subcontas PF. Decisão atual: **Pagar.me** (2026-11-22).
  A integração DEVE ficar isolada em um único módulo/adaptador da API, para que
  trocar de gateway não espalhe mudanças pelo código
- O aceite do Termo de Responsabilidade DEVE ser registrado por reserva, com
  versão do termo, data/hora e usuário
- Configuração e segredos apenas por variáveis de ambiente, nunca no repositório
- Formatação e lint por ferramenta em cada projeto. Estilo de código não é
  discutido em revisão
- Contrato da API em **OpenAPI gerado a partir do código** da API (schemas de
  validação das rotas), exportado para `openapi.json` no projeto da API.
  Decisão atual (2026-11-22); reavaliar quando o front-end começar a consumir o
  contrato
- **A definir:** hospedagem de cada projeto. Ao decidir, registrar aqui (alteração MINOR)

## Fluxo de desenvolvimento

- Mudanças em pagamento, split, reserva/disponibilidade, controle de acesso ou
  passe DEVEM passar pelo fluxo spec → plano → tarefas. Correções pequenas de UI
  podem ser feitas direto
- A spec é escrita e aprovada em `vagou-specs`. Cada projeto afetado escreve o
  próprio `plans/<nnn>-<feature>/plan.md` e `tasks.md` na sua pasta, com
  o mesmo número da spec
- Todo plano DEVE ter uma seção **"Conferência da constituição"** listando cada
  princípio e como é atendido (ou a justificativa da exceção)
- Mudanças no contrato da API DEVEM ser propostas no plano da API e revisadas
  pelo time de front-end antes da implementação. O front-end PODE trabalhar em
  paralelo usando o contrato aprovado (mock)
- Integrações com gateway DEVEM ser testadas no sandbox do gateway, incluindo
  webhook repetido e webhook fora de ordem, antes de ir para produção
- Uma feature só está pronta quando os testes passam em cada projeto e o fluxo
  reserva → pagamento → passe → validação na portaria funciona de ponta a ponta

## Governança

- Esta constituição tem precedência sobre qualquer spec, plano, `CLAUDE.md` ou
  instrução de tarefa, em qualquer projeto
- Alterações são feitas em `vagou-specs` e seguem versionamento semântico: MAJOR
  para remover ou redefinir um princípio, MINOR para adicionar princípio/seção ou
  registrar decisão, PATCH para ajustes de redação
- Após uma alteração MAJOR, specs e planos em andamento DEVEM ser conferidos de novo
- Toda alteração DEVE atualizar a versão e a data abaixo

**Versão:** 1.6.0 | **Ratificada em:** 2026-11-22 | **Última alteração:** 2026-12-31
