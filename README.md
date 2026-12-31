# Vagou

**Aluguel de vagas de garagem entre vizinhos do mesmo condomínio.**

O morador anuncia a vaga que fica ociosa (no horário de trabalho, numa viagem) e o vizinho
que precisa reserva por hora, diária, fim de semana ou mês, com pagamento por Pix ou
cartão. A portaria recebe um passe digital com a placa e o horário, e o dinheiro é
dividido na hora: 85% para o dono da vaga e 15% para a plataforma.

Tudo fica dentro do condomínio. Ninguém de fora anuncia nem reserva, o que mantém o
produto dentro da Lei 12.607/2012, que proíbe alugar vaga a estranhos ao condomínio.

> **Status:** em desenvolvimento. O cadastro e o controle de acesso (spec 001) estão
> prontos na API e no Web App. Vagas, reservas, pagamento e passe ainda não.

## Quem usa

| Perfil       | O que faz no Vagou                                                |
| ------------ | ----------------------------------------------------------------- |
| **Morador**  | Anuncia a própria vaga ou reserva a de um vizinho                 |
| **Síndico**  | Aprova moradores, gera convites e o QR Code de cadastro do prédio |
| **Portaria** | Confere se um carro pode ocupar uma vaga naquele horário          |
| **Admin**    | Cadastra o condomínio e o síndico (equipe do Vagou)               |

## Como o repositório está organizado

Um monorepo com um projeto por pasta. Cada projeto é instalado, testado e versionado à
parte, e a API e o Web App só se falam pelo contrato da API.

```
vagou/
├── vagou-specs/   o quê e por quê: constituição, PRD e specs de feature
├── vagou-api/     API: regras de negócio, banco e contrato (openapi.json)
└── vagou-web/     Web App: telas do morador, do síndico e da portaria
```

| Pasta                       | Stack                                                            |
| --------------------------- | ---------------------------------------------------------------- |
| [vagou-api](vagou-api/)     | Node.js 24, TypeScript, Fastify, PostgreSQL 16, Kysely, Vitest   |
| [vagou-web](vagou-web/)     | React, Vite, React Router, CSS Modules, Vitest + Testing Library |
| [vagou-specs](vagou-specs/) | Markdown                                                         |

## Como o projeto é construído

O desenvolvimento segue **Spec-Driven Development**:

1. A [constituição](vagou-specs/constitution.md) define os princípios que nada pode
   quebrar (por exemplo: cada condomínio é um mundo fechado, o dinheiro não passa pela
   conta da plataforma, nunca duas reservas na mesma vaga ao mesmo tempo).
2. Cada feature começa como uma spec em [vagou-specs/specs](vagou-specs/specs/README.md),
   que descreve o comportamento esperado e os critérios de aceite.
3. A API e o Web App escrevem cada um o seu `plan.md` e `tasks.md` em
   `plans/<nnn>-<feature>/`, com o mesmo número da spec.
4. As tarefas são implementadas uma por vez, com testes.

| #   | Feature                             | Spec     | API          | Web          |
| --- | ----------------------------------- | -------- | ------------ | ------------ |
| 001 | Onboarding e controle de acesso     | Aprovada | Implementada | Implementada |
| 002 | Cadastro de vagas e disponibilidade | Revisada | —            | —            |
| 003 | Onboarding financeiro do locador    | Rascunho | —            | —            |
| 004 | Busca, reserva e checkout           | Revisada | —            | —            |
| 005 | Passe digital e portaria            | Revisada | —            | —            |
| 006 | Cancelamento, estorno e atraso      | Revisada | —            | —            |

## Rodando localmente

Pré-requisitos: Node.js 24 e Docker.

```bash
git clone git@github.com:filipeassad/vagou.git
cd vagou
```

**API** (terminal 1):

```bash
cd vagou-api
npm install
cp .env.example .env    # preencha o JWT_SECRET (o comando para gerar está no arquivo)
npm run db:up           # Postgres 16 no Docker, porta 5433
npm run db:migrate
npm run admin:criar -- --name "Admin" --email admin@vagou.local   # mostra o link para definir a senha
npm run dev             # http://localhost:3333 (documentação em /docs)
```

**Web App** (terminal 2):

```bash
cd vagou-web
npm install
npm run dev             # http://localhost:5173
```

Abra o link que o `admin:criar` mostrou, defina a senha e entre em
http://localhost:5173/entrar. Em desenvolvimento os e-mails não são enviados: os links de
convite, senha e aprovação aparecem no terminal da API.

**Testes:** `npm test` dentro de cada pasta (a API precisa do Postgres rodando; ela cria
o banco de testes sozinha).

## Documentação

- [Constituição](vagou-specs/constitution.md): princípios do produto e regras técnicas
- [PRD](vagou-specs/prd.md): requisitos do produto
- [Glossário](vagou-specs/glossario.md): locador, locatário, escrow, split...
- [Specs de feature](vagou-specs/specs/README.md): o que cada feature faz e o status
- `vagou-api/CLAUDE.md` e `vagou-web/CLAUDE.md`: stack, estrutura de pastas e convenções
  de cada projeto
