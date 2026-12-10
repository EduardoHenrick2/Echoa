# Echoa

Plataforma adaptativa para aprender inglês, conectando Listening, Speaking, Reading, Writing, Grammar e Vocabulary em uma jornada contínua. Música e prática contextual são módulos pedagógicos importantes, sem substituir as demais competências.

## Estado atual

O repositório começou vazio. O prompt mestre agora aprova Next.js/React/TypeScript/Tailwind, ASP.NET Core/C# e PostgreSQL. O produto está sendo construído por fases na branch `codex/echoa-autonomous-development`; consulte o status e o backlog para o estágio real. Não há deploy autorizado.

## Princípios do produto

- Aprendizagem orientada por evidências: XP e nível de jogo são separados da proficiência linguística.
- Inglês é o idioma inicial; os modelos já carregam o contexto de idioma para expansão futura.
- Integrações de música respeitam direitos separados de reprodução, letra, sincronização, tradução e exercícios derivados.
- Voz, histórico de aprendizagem e conversas não são enviados a provedores externos sem revisão e autorização.
- O Dashboard segue as referências visuais aprovadas e não contém player de música nem imagens de artistas.

## Começando

Consulte [AGENTS.md](AGENTS.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/DEVELOPMENT_WORKFLOW.md](docs/DEVELOPMENT_WORKFLOW.md) e [docs/IMPLEMENTATION_BACKLOG.md](docs/IMPLEMENTATION_BACKLOG.md) antes de trabalhar. O inventário atual está em [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md).

### Execução local (PowerShell)

1. Na raiz, copie `.env.example` para `.env` e defina `ECHOA_DB_PASSWORD` com uma senha local. Esse arquivo é usado pelo Docker Compose; não o versione.
2. Inicie o PostgreSQL: `docker compose up -d postgres`.
3. Em um terminal, defina ` $env:Echoa__SeedDemoData = 'true' ` e ` $env:ECHOA_DEMO_PASSWORD = '<senha local forte>' `, então execute `dotnet run --project apps/api/Echoa.Api/Echoa.Api.csproj --launch-profile http`. O seed só roda em Development, quando optado explicitamente, e cria `gabriel.demo@echoa.local`.
4. Copie `apps/web/.env.example` para `apps/web/.env.local`; no terminal da web, execute `npm ci` e `npm run dev` dentro de `apps/web`.
5. Abra `http://localhost:3000`. O login demo usa `gabriel.demo@echoa.local` e a senha local informada em `ECHOA_DEMO_PASSWORD`. Sem API/banco configurados, o Dashboard de desenvolvimento mostra uma prévia identificada como demonstração.

O e-mail de confirmação/reset no ambiente Development é salvo em `%TEMP%\echoa-dev-mail`; nenhuma mensagem é enviada a um provedor. Nunca reutilize senha real no seed local.
