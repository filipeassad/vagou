# Glossário do Vagou

Termos usados no PRD, na constituição e nas specs. Na dúvida, vale o que está aqui.

## Pessoas e perfis

| Termo | Quem é | Exemplo |
| --- | --- | --- |
| **Locador** | O **dono da vaga** que a anuncia. Define preço e disponibilidade e **recebe** 85% do valor. | Ana viaja na semana e anuncia a vaga 42 |
| **Locatário** | Quem **aluga** a vaga: busca, reserva, **paga** e usa. | Bruno recebe visita e reserva a vaga 42 no sábado |
| **Visitante** | Pessoa de fora que usa a vaga reservada por um locatário. Não tem conta no app. | O sogro do Bruno, com o carro dele |
| **Morador** | Qualquer pessoa com vínculo aprovado no condomínio. Pode ser locador, locatário ou os dois. | |
| **Proprietário / inquilino** | Situação do morador em relação ao **apartamento** (dono ou quem aluga o apartamento). Não tem relação com a vaga. | O síndico pode proibir inquilinos de anunciar vagas |
| **Síndico** | Gestor do condomínio no app: aprova moradores e vagas, configura regras. Também é morador. | |
| **Portaria** | Acesso do porteiro para validar quem pode usar cada vaga. | |
| **Admin** | Equipe da plataforma Vagou. Cadastra condomínios e síndicos. | |

## Cadastro e acesso

| Termo | Significado |
| --- | --- |
| **Vínculo** | Ligação de um morador com uma unidade de um condomínio. Pode estar pendente, aprovado, recusado ou removido. |
| **QR Code do condomínio** | Link geral de cadastro, afixado no elevador. Quem entra por ele fica pendente de aprovação do síndico. |
| **Convite** | Link individual, de uso único, gerado pelo síndico para uma unidade. Quem usa já entra aprovado. Vale 7 dias por padrão. |
| **Permissão de anunciar** | Autorização dada pelo síndico para o morador cadastrar vagas. |

## Reservas e preços

| Termo | Significado |
| --- | --- |
| **Avulso** | Reserva cobrada por hora (horas × preço da hora). |
| **Diária** | Pacote de 24 horas a partir do início da reserva. |
| **Pacote de fim de semana** | De sexta 18h até domingo 23h59. |
| **Mensalidade pré-paga** | 30 dias pagos de uma vez. |
| **Mensalidade recorrente** | Cobrada todo mês automaticamente, até a duração máxima do condomínio (6 meses por padrão). |
| **Passe digital** | Comprovante da reserva confirmada, validado pela portaria. |

## Pagamentos

| Termo | Significado |
| --- | --- |
| **Gateway** | Empresa que processa os pagamentos (hoje: Pagar.me). |
| **Split** | Divisão automática do pagamento na origem: 85% para o locador, 15% para a plataforma. O dinheiro não passa pela conta da plataforma. |
| **Recebedor / subconta** | Conta do locador dentro do gateway, onde caem os 85%. |
| **Taxa do gateway** | Valor cobrado pelo gateway por pagamento. É paga pelo locatário, somada no checkout. |
| **Escrow (retenção)** | Período em que o valor do locador fica bloqueado: até 24h após o **início** da reserva. Permite estornar se algo der errado. |
| **Saldo retido / disponível** | Retido: ainda no escrow. Disponível: pode ser sacado. |
| **Saque** | Transferência do saldo disponível da subconta do locador para a conta bancária dele, feita pelo app. |
| **Estorno** | Devolução do valor ao locatário, revertendo o split. |
| **Chargeback** | Contestação de uma compra no cartão feita pelo locatário junto ao banco. O prejuízo é dividido 85/15. |
| **Webhook** | Aviso automático que o gateway envia à API (ex.: "pagamento confirmado"). |
