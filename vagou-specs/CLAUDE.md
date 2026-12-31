# vagou-specs

Pasta de produto do monorepo do Vagou: o **quê** e o **porquê**. Não contém código.

@constitution.md

## Conteúdo

- `constitution.md`: princípios que valem para todos os projetos
- `prd.md`: documento de requisitos do produto (origem das specs)
- `glossario.md`: significado de locador, locatário, escrow, split etc. Usar
  sempre esses termos nas specs
- `specs/<nnn>-<feature>/spec.md`: specs de feature (ver `specs/README.md`)
- `discovery/`: investigações para destravar decisões (opções, custos, fontes).
  Uma discovery termina numa decisão registrada na spec ou na constituição

## Regras para specs

- Spec NÃO cita tecnologia (banco, framework, biblioteca). Isso fica no `plan.md`
  de cada projeto (`vagou-api`, `vagou-web`)
- Seções: Problema, Objetivos, Fora do escopo, Requisitos (EARS),
  Critérios de aceite (Dado/Quando/Então), Casos de borda, Perguntas em aberto
- O que não se sabe vai para "Perguntas em aberto", nunca é inventado
- Respostas às perguntas são escritas na própria spec (`**R:** ...`)
