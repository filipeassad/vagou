# Ecossistema Vagou

Monorepo do Vagou: um único repositório git com os projetos em pastas lado a lado
(os `CLAUDE.md` de cada um dependem desse layout):

- `vagou-specs/`: constituição, PRD e specs de feature (produto)
- `vagou-api/`: API (back-end)
- `vagou-web/`: Web App (front-end)

@vagou-specs/constitution.md

Cada projeto tem o próprio `CLAUDE.md` com stack e comandos, e é instalado, testado e
versionado (`package.json`) separadamente. Os commits são feitos neste repositório; um
commit que muda mais de um projeto deveria dizer, na mensagem, o que mudou em cada um.
