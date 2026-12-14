# Echoa

Plataforma adaptativa para aprender inglês conectando **Listening**, **Speaking**, **Reading**, **Writing**, **Grammar** e **Vocabulary** em uma jornada contínua, com identidade visual 2D em pixel art e suporte a interface em `pt-BR` e `en-US`.

---

## Princípios do produto

- **Evidência separada de gamificação:** XP, sequência diária (`streak`), nível de jogo e conquistas são armazenados separadamente das estimativas provisórias de proficiência.
- **Dashboard focado na jornada:** o painel inicial exibe plano do dia, resumo de evolução, competências e insight da Echoa — sem player de música nem imagens de artistas (regra explícita de escopo; música pertence a `/musicas`).
- **Direitos e privacidade por camada:** áudio, letras, sincronização, tradução e processamento por IA possuem metadados de direitos separados; o catálogo atual usa conteúdo original da Echoa.
- **Sem envio automático para terceiros:** o Tutor IA atual usa um provedor determinístico local e o Speaking grava apenas localmente no navegador (sem upload de áudio). Integrações externas (SMTP de produção, provedores de IA/STT/TTS, catálogos musicais e Rastro) são habilitadas apenas com configuração e aprovação explícitas.

---

## Módulos implementados

| Rota / Área | Descrição |
|---|---|
| `/` (Dashboard) | Saudação, jornada visual, estimativa de fluência atual, competências, plano diário adaptativo e insight da Echoa (com prévia demonstrativa apenas em `Development`). |
| `/entrar` (Autenticação) | Login, cadastro, recuperação por código e redefinição de senha via cookies `HttpOnly` e proteção CSRF (`X-CSRF-TOKEN`). |
| `/licoes` e `/licoes/[activityCode]` | Catálogo e sessões de Listening, Reading, Writing, Grammar, Vocabulary e prática guiada de Speaking. |
| `/agenda` | Plano semanal de estudos em UTC com retomada direta das atividades do dia. |
| `/vocabulario` | Baralho pessoal de vocabulário com repetição espaçada determinística e fila de revisão. |
| `/musicas` e `/musicas/[trackCode]` | Experiência musical com faixa original da Echoa, síntese local, destaque por verso, exercício cloze e salvamento de vocabulário. |
| `/tutor` | Simulações locais em 3 etapas com limites de entrada, proteção contra prompt-extraction e personalização opt-in via progresso recente. |
| `/evolucao` | Histórico de 8 semanas, confiança por competência e evidências pontuadas (sem armazenar texto bruto de respostas). |
| `/metas` | Metas semanais configuráveis de minutos por dia e dias ativos. |
| `/conquistas` | Marcos de gamificação (atividades, sequências e XP) desbloqueados de forma idempotente. |
| `/perfil` | Preferências do aprendiz (`pt-BR` / `en-US`), exportação JSON privada (`/api/v1/me/export`) e exclusão de conta confirmada por senha. |

---

## Arquitetura e stack

- **Frontend (`apps/web`):** Next.js 16, React 19, TypeScript, CSS Modules + Tailwind CSS v4. O navegador conversa apenas com a mesma origem via BFF em `/api/echoa/[...path]` e Server Components usando `echoaUpstream`.
- **Backend (`apps/api/Echoa.Api` + `src/`):** ASP.NET Core (.NET 10 LTS) organizado em monólito modular:
  - `src/Echoa.Domain` — regras de domínio, pontuação, repetição espaçada e gamificação.
  - `src/Echoa.Application` — casos de uso, catálogos originais, estimador adaptativo (`adaptive-v1`), planejador diário e provedor local do Tutor.
  - `src/Echoa.Infrastructure` — EF Core 10 LTS, PostgreSQL (Npgsql), ASP.NET Core Identity, persistência de chaves Data Protection e adaptador de e-mail local.
- **Banco de dados:** PostgreSQL 18 (local via Docker Compose na porta `55432`/`5433` ou **Neon** em produção/preview no schema privado `echoa`).
- **Hospedagem (`vercel.json` + `Dockerfile.vercel`):** Vercel Services (`web` Next.js + `api` container ASP.NET Core em `gru1`), com binding privado `ECHOA_API_URL` e proteção opcional por cabeçalho `X-Echoa-Gateway`.

---

## Estrutura do repositório

```text
apps/
  api/Echoa.Api/              API ASP.NET Core, autenticação, saúde e segurança
  web/                        Aplicação Next.js, BFF proxy, UI e testes Playwright
src/
  Echoa.Domain/               Entidades e regras puras de domínio
  Echoa.Application/          Casos de uso, catálogos e contratos
  Echoa.Infrastructure/       EF Core, migrações e adaptadores de persistência/e-mail
tests/
  Echoa.Domain.Tests/         Testes unitários de domínio
  Echoa.Application.Tests/    Testes de aplicação
  Echoa.Api.IntegrationTests/ Testes de integração com PostgreSQL isolado
docs/                         Arquitetura, decisões, contratos, QA, Vercel/Neon e backlog
```

---

## Execução local (PowerShell)

### Pré-requisitos
- **Node.js 24 LTS** (`.nvmrc`) e **npm**
- **.NET SDK 10.0.405** (`global.json`)
- **Docker Desktop** (ou PostgreSQL 18 local dedicado)

### Passo a passo

1. Na raiz, copie `.env.example` para `.env` e defina `ECHOA_DB_PASSWORD` com uma senha local (não versione `.env`).
2. Suba o PostgreSQL local:
   ```powershell
   docker compose up -d postgres
   ```
3. Em um terminal na raiz, inicie a API com seed opcional de demonstração (`Development` apenas):
   ```powershell
   $env:Echoa__SeedDemoData = 'true'
   $env:ECHOA_DEMO_PASSWORD = '<senha-local-forte>'
   dotnet run --project apps/api/Echoa.Api/Echoa.Api.csproj --launch-profile http
   ```
   Os e-mails de confirmação e recuperação em `Development` são gravados localmente em `%TEMP%\echoa-dev-mail`.
4. Copie `apps/web/.env.example` para `apps/web/.env.local` (apontando `ECHOA_API_URL` para a API local) e inicie o frontend:
   ```powershell
   cd apps/web
   npm ci
   npm run dev
   ```
5. Acesse `http://localhost:3000`. Sem API/banco disponíveis em `Development`, o Dashboard exibe uma prévia identificada como demonstração.

---

## Validação e testes

- **Backend (.NET):**
  ```powershell
  dotnet build -c Release
  dotnet test -c Release --filter "FullyQualifiedName!~IntegrationTests"
  ```
  Para executar a suíte de integração contra um banco PostgreSQL descartável e isolado (`echoa_integration_test`), configure `ECHOA_TEST_CONNECTION_STRING` antes de rodar `dotnet test tests/Echoa.Api.IntegrationTests/Echoa.Api.IntegrationTests.csproj -c Release`.
- **Frontend (`apps/web`):**
  ```powershell
  npm test            # testes unitários Node (incluindo BFF proxy)
  npm run typecheck   # next typegen + tsc --noEmit
  npm run lint        # ESLint
  npm run build       # build de produção Next.js
  npm run test:e2e    # testes Playwright (use test:e2e:authenticated para fluxo DB completo)
  ```

---

## Hospedagem e pendências atuais

- O deploy no Vercel utiliza `vercel.json` (Next.js + container ASP.NET Core) conectado ao **Neon** (`health/live` e `health/ready` verificados com `200 OK`).
- **Autenticação hospedada (`Echoa__HostedAuth__Enabled`):** permanece desligada em produção até concluir a configuração de SMTP transacional, `PublicOrigin`, `GatewaySecret` / `ECHOA_GATEWAY_SECRET` e validar o ciclo completo em **Preview** antes de ativar em **Production**. Veja [docs/VERCEL_NEON.md](docs/VERCEL_NEON.md) e [docs/HOSTED_PREVIEW.md](docs/HOSTED_PREVIEW.md).
- **Documentação principal:** [AGENTS.md](AGENTS.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/DECISIONS.md](docs/DECISIONS.md), [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md), [docs/IMPLEMENTATION_BACKLOG.md](docs/IMPLEMENTATION_BACKLOG.md) e [docs/QUALITY_REPORT.md](docs/QUALITY_REPORT.md).
