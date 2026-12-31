# PRD — Versão 1.1

**Plataforma de Aluguel Interno de Vagas em Condomínios**
Web App B2B2C Fechado • Uso Exclusivo entre Moradores • Monetização via Split de Pagamentos

- **Formato do Produto:** Web App Responsivo (acesso via navegador / QR Code)
- **Modelo de Negócio:** 100% gratuito para o condomínio; Split de 15% nas transações
- **Perfil Operacional:** Solo Founder / Bootstrap (hospedagem alvo de US$ 20/mês)
- **Escopo Jurídico:** Restrito a moradores e vizinhos do mesmo condomínio

## 1. Visão Geral e Proposta de Valor

### 1.1. O Problema

Moradores de condomínios residenciais enfrentam dificuldades recorrentes para acomodar veículos de visitantes, segundos carros temporários, veículos de porte maior (SUVs/picapes) ou prestadores de serviço em obras. Em paralelo, muitos vizinhos deixam suas vagas ociosas durante o horário comercial (trabalho híbrido) ou em viagens. Hoje, a negociação ocorre informalmente em grupos de WhatsApp, onde mensagens se perdem, há constrangimento na cobrança financeira entre vizinhos e falta controle formal para a portaria.

### 1.2. A Solução

Um Web App exclusivo para uso interno de cada condomínio que permite aos moradores anunciar vagas ociosas (por hora, diária, fim de semana ou mês) e reservá-las com pagamento integrado via Pix/Cartão, geração automática de comprovante digital para a portaria e divisão financeira automatizada (Split).

### 1.3. Adequação Jurídica

Ao restringir o uso exclusivamente a moradores e vizinhos do mesmo condomínio, o produto elimina o principal entrave legal do setor: a proibição da Lei Federal nº 12.607/2012 (que veta o aluguel de vagas para pessoas estranhas ao condomínio sem alteração de convenção) e respeita integralmente o direito de preferência dos condôminos previsto no Art. 1.338 do Código Civil.

## 2. Público-Alvo e Personas

- **Locador (Dono da Vaga):** Morador sem carro, adepto do trabalho híbrido ou viajante frequente que deseja gerar renda extra segura sem abrir o prédio para desconhecidos.
- **Locatário (Morador Demandante):** Morador que precisa de vaga extra rápida para visitas, familiares, reformas/prestadores de serviço ou segundo veículo temporário.
- **Síndico / Administradora (Gatekeeper):** Busca reduzir conflitos de estacionamento irregular, aumentar o controle da portaria e oferecer uma solução gratuita e útil aos condôminos.
- **Portaria (Operacional):** Precisa validar de forma rápida e visual se determinado veículo está autorizado a ocupar uma vaga específica durante um período.

## 3. Escopo Funcional (MVP)

### 3.1. Onboarding e Controle de Acesso (Fricção Zero)

- **Acesso por Link e QR Code:** Entrada direta pelo navegador mobile via QR Code fixado em elevadores e murais do condomínio, sem necessidade de baixar aplicativo nas lojas.
- **Validação de Vínculo:** Cadastro do morador associado ao código exclusivo do condomínio, bloco/torre e número da unidade (com aprovação rápida pelo síndico ou validação prévia).

### 3.2. Gestão de Vagas e Disponibilidade (Locador)

- **Cadastro da Vaga:** Número/identificação da vaga, pavimento/setor, porte suportado (compacto, padrão, SUV/picape) e diferenciais (vaga livre/não presa, próxima ao elevador, carregador elétrico).
- **Calendário Recorrente e Avulso:** Configuração de janelas automáticas (ex: segunda a sexta, das 08h às 18h) ou bloqueio de datas específicas.
- **Precificação Flexível:** Definição de valores por hora, diária, pacote de fim de semana ou mensalidade.
- **Onboarding Financeiro:** Cadastro simplificado (Nome, CPF, E-mail e Chave Pix) para criação automática de subconta/recebedor no gateway de pagamentos.

### 3.3. Busca, Reserva e Checkout (Locatário)

- **Filtro por Data e Horário:** Exibição apenas de vagas disponíveis no intervalo exato solicitado, bloqueando conflitos de reserva (double booking).
- **Identificação do Veículo:** Preenchimento obrigatório da placa, modelo e cor do veículo que utilizará a vaga (do morador ou do visitante).
- **Pagamento Integrado:** Checkout rápido via Pix (QR Code e Copia e Cola) com confirmação assíncrona em tempo real.

### 3.4. Operação, Portaria e Regras de Uso

- **Passe Digital de Garagem:** Comprovante gerado após pagamento contendo número da vaga, placa do veículo, morador responsável e horário limite de saída.
- **Notificação para Portaria:** Envio automático dos dados da reserva (via painel web simplificado da portaria, e-mail ou webhook) para conferência de acesso.
- **Termo de Responsabilidade:** Aceite digital deixando explícito que multas internas ou danos causados pelo veículo são de responsabilidade do morador locatário, com regra de cobrança adicional por atraso.

## 4. Arquitetura Técnica e Split de Pagamentos

### 4.1. Infraestrutura e Provedores Recomendados

O Web App será hospedado em infraestrutura enxuta (orçamento alvo de US$ 20/mês) integrada a um gateway de pagamentos com Split Nativo e suporte a subcontas de Pessoa Física (donos das vagas):

| Provedor | Funcionamento do Split | Custo Médio (Pix) | Ponto Forte para Dev Solo |
| --- | --- | --- | --- |
| Asaas | Cria subcontas (White Label) via API para cada dono de vaga e divide o Pix/Cartão na hora. | ~R$ 0,99 a R$ 1,99 por Pix | Sem burocracia complexa de aprovação; suporte ágil e SDKs simples. |
| Pagar.me (Stone) | Modelo de Recebedores (Recipients). ID do recebedor e percentual enviados no payload. | ~0,99% a 1,19% | Documentação madura para marketplaces e controle granular de antecipação. |
| Stripe Connect | Contas Express ou Custom conectadas à plataforma (application_fee_amount). | ~0,99% + taxa fixa | Checkout pronto de alta conversão e Webhooks altamente confiáveis. |

### 4.2. Fluxo Financeiro e Prevenção de Bitributação

- **Divisão na Origem (85% / 15%):** No momento da liquidação do Pix, o gateway envia 85% diretamente para a subconta do dono da vaga e 15% para a conta da plataforma. O valor integral nunca transita pelo CNPJ da plataforma, garantindo tributação (Simples Nacional ~6%) apenas sobre os 15% de comissão.
- **Escrow (Retenção Temporária):** Bloqueio do saque na subconta do locador até 24 horas após o início da reserva, permitindo estorno integral automatizado caso a vaga esteja ocupada indevidamente ou haja desistência.
- **Idempotência e Webhooks:** Validação de assinatura do evento PAYMENT_CONFIRMED e registro do transaction_id como chave única no banco de dados para evitar confirmações duplicadas.
- **Taxas e Emissão Fiscal:** Regra clara de absorção ou repasse da taxa fixa do gateway nas reservas de baixo valor e emissão automatizada de NFS-e apenas sobre os 15% contra o CPF do locador.

## 5. Projeção Financeira e Metas (Ano 1 — Cenário Bootstrap)

- **Investimento Inicial (CAPEX):** R$ 500,00 (domínio e impressão de materiais físicos com QR Code para elevadores e murais).
- **Custo Fixo Mensal Base:** ~R$ 465,00/mês (US$ 20 de hospedagem + R$ 350 de contabilidade e ferramentas), somado a verba progressiva de aquisição local (R$ 300 a R$ 3.000/mês).
- **Premissas de Crescimento:** Evolução de 3 condomínios ativos no Mês 1 até 223 condomínios no Mês 12 (churn de 2%/mês), ticket médio de R$ 65,00 por locação e maturação de 8 para 28 transações/mês por prédio.
- **Exposição Máxima de Caixa:** -R$ 1.278,24 (atingida no Mês 2), viabilizando a operação com recursos próprios.
- **Break-even e Payback:** Ponto de equilíbrio operacional no Mês 3 (16 condomínios ativos) e recuperação total do investimento no Mês 4.
- **Resultado Acumulado no Ano 1:** Volume transacionado (GMV) de R$ 1,55 milhão, Receita Bruta de R$ 233,12 mil e Lucro Líquido acumulado de R$ 173,94 mil.

## 6. Critérios de Sucesso do MVP (KPIs)

- **Taxa de Ativação por Condomínio:** Mínimo de 10% das unidades cadastradas nos primeiros 30 dias após a instalação dos QR Codes.
- **Liquidez Inicial:** Pelo menos 8 reservas concluídas no primeiro mês de operação de cada novo condomínio.
- **Taxa de Falha ou Disputa:** Menos de 2% de transações estornadas por conflito de horário ou falha de comunicação com a portaria.
