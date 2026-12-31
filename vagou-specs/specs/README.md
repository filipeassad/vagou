# Specs do MVP

Cada pasta é uma feature com `spec.md` (o quê e por quê, sem tecnologia). Toda
spec e todo plano respeitam a [constituição](../constitution.md). Termos como
locador, locatário, escrow e split estão no [glossário](../glossario.md).

As specs descrevem o **produto** e valem para qualquer cliente (web hoje,
mobile amanhã). Por isso existe uma spec por feature, não uma por projeto. Os
planos técnicos ficam no repositório de cada projeto, com o mesmo número:

```
vagou-specs/specs/001-onboarding-acesso/spec.md   ← o quê (este repo)
vagou-api/plans/001-onboarding-acesso/plan.md     ← como, no back-end
vagou-web/plans/001-onboarding-acesso/plan.md     ← como, no front-end
```

## Ordem de implementação

| #   | Feature                                                                  | Depende de | Spec     | API                  | Web                  |
| --- | ------------------------------------------------------------------------ | ---------- | -------- | -------------------- | -------------------- |
| 001 | [Onboarding e controle de acesso](001-onboarding-acesso/spec.md)         | —          | Aprovada | Implementada (0.1.0) | Implementada (0.1.0) |
| 002 | [Cadastro de vagas e disponibilidade](002-vagas-disponibilidade/spec.md) | 001        | Revisada | —                    | —                    |
| 003 | [Onboarding financeiro do locador](003-onboarding-financeiro/spec.md)    | 001        | Rascunho | —                    | —                    |
| 004 | [Busca, reserva e checkout](004-reserva-checkout/spec.md)                | 002, 003   | Revisada | —                    | —                    |
| 005 | [Passe digital e portaria](005-passe-portaria/spec.md)                   | 004        | Revisada | —                    | —                    |
| 006 | [Cancelamento, estorno e atraso](006-cancelamento-estorno/spec.md)       | 004, 005   | Revisada | —                    | —                    |

- Spec: Rascunho → Revisada (perguntas respondidas) → Aprovada
- API / Web: — → Planejada → Em andamento → Implementada (com a versão publicada)

## Antes do primeiro plano

- [x] Responder as perguntas em aberto da spec 001
- [x] Decidir a stack da API e do Web App (ver `CLAUDE.md` de cada repositório)
- [ ] Decidir hospedagem, gateway e formato do contrato da API

## Fluxo por feature

1. **vagou-specs:** revisar `spec.md`, responder as perguntas em aberto na
   própria spec e marcar como Aprovada
2. **vagou-api:** escrever `plans/<nnn>-<feature>/plan.md` (decisões citando o
   requisito que atendem, mudanças no contrato da API, "Conferência da
   constituição") e `tasks.md` (cada tarefa com verificação)
3. **vagou-web:** revisar a mudança de contrato proposta pela API e escrever o
   próprio `plan.md` e `tasks.md`. Pode implementar em paralelo usando o
   contrato aprovado como mock
4. Cada time implementa uma tarefa por vez no seu repositório
5. Validar todos os critérios de aceite da spec de ponta a ponta e atualizar a
   tabela acima
