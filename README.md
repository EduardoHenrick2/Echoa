<p align="center">
  <img src="apps/web/public/brand/echoa-mark.svg" alt="Logo da Echoa" width="72" height="72" />
</p>

<h1 align="center">Echoa</h1>

<p align="center">
  <strong>Learn through every sound</strong><br />
  Plataforma adaptativa para aprender inglês conectando Listening, Speaking, Reading, Writing, Grammar e Vocabulary em uma jornada contínua.
</p>

<p align="center">
  <a href="https://github.com/EduardoHenrick2/Echoa/actions/workflows/ci.yml">
    <img src="https://github.com/EduardoHenrick2/Echoa/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI" />
  </a>
  <img src="https://img.shields.io/badge/.NET-10%20LTS-512BD4?logo=dotnet&logoColor=white" alt=".NET 10 LTS" />
  <img src="https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/PostgreSQL-18-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL 18" />
  <img src="https://img.shields.io/badge/Vercel-Services-000000?logo=vercel&logoColor=white" alt="Vercel Services" />
</p>

---

## Sobre o sistema

A **Echoa** organiza o estudo de inglês em torno de evidências reais de aprendizagem, prática guiada e música contextual. O aluno acompanha seu progresso diário e semanal no Dashboard, executa lições curtas de todas as competências, revisa vocabulário com repetição espaçada, pratica compreensão auditiva com letras sincronizadas e interage com um tutor local determinístico — mantendo a evolução linguística separada de recompensas de jogo.

### Website e hospedagem

- **URL de produção (Vercel):** [https://echoa-two.vercel.app](https://echoa-two.vercel.app)
- **Região e infraestrutura:** Vercel Services (`web` Next.js + `api` container ASP.NET Core em `gru1` / São Paulo) conectados ao **PostgreSQL Neon** (schema privado `echoa`).
- **Estado atual:** `Echoa__HostedAuth__Enabled=true` com `Echoa__HostedAuth__RequireConfirmedEmail=false`, `PublicOrigin`, `GatewaySecret`/`ECHOA_GATEWAY_SECRET` e persistência de chaves Data Protection no Neon ativos em Produção. Cadastro direto e login por cookie (`HttpOnly`, `Secure`, `SameSite=Strict`) com proteção CSRF funcionam em `/entrar`. Fluxos dependentes de e-mail (`/forgotPassword`, `/resetPassword`, `/resendConfirmationEmail`, `/confirmEmail`) retornam `503` (`email_delivery_not_configured`) até a configuração de um servidor SMTP transacional. Os endpoints `/api/v1/health/live` e `/api/v1/health/ready` respondem `200 OK`.

---

## Princípios do produto

- **Evidência separada de gamificação:** XP, sequência diária (`streak`), nível de jogo e conquistas ficam isolados das estimativas provisórias de proficiência (`adaptive-v1`).
- **Dashboard focado na jornada:** o painel inicial exibe plano diário, jornada, estimativa de fluência, competências e insight da Echoa — **sem player de música nem imagens de artistas** (experiências musicais pertencem exclusivamente a `/musicas`).
- **Direitos e privacidade por camada:** áudio, letras, sincronização, tradução e processamento por IA carregam metadados de direitos separados; o catálogo atual utiliza conteúdo original da Echoa.
- **Privacidade por padrão:** o Tutor IA usa provedor determinístico local, respostas de atividades não são armazenadas após a avaliação e gravações de Speaking ficam apenas na memória do navegador (sem upload). Integrações externas (SMTP de produção, LLMs/STT/TTS, catálogos musicais e Rastro) exigem configuração e aprovação explícitas.
- **Identidade visual 2D em pixel art:** tema noturno em azul-marinho e ciano com componentes acessíveis, suporte a `prefers-reduced-motion` e idioma de interface configurável (`pt-BR` e `en-US`).

---

## Arquitetura

```mermaid
flowchart LR
  Browser[Navegador do Aluno] -->|HTTPS mesma origem| Web[Next.js Web App + BFF /api/echoa]
  Web -->|ECHOA_API_URL + X-Echoa-Gateway| API[ASP.NET Core Modular Monolith]
  API --> App[Echoa.Application]
  App --> Domain[Echoa.Domain]
  App --> Infra[Echoa.Infrastructure / EF Core 10]
  Infra --> DB[(PostgreSQL 18 / Neon)]
  Infra -. habilitado via configuração .-> SMTP[SMTP Transacional]
  API -. contrato futuro somente leitura .-> Rastro[Rastro]
```

### Stack tecnológica

| Camada | Tecnologia | Observações |
|---|---|---|
| **Frontend & BFF** | Next.js 16.5, React 19, TypeScript, Tailwind CSS v4, CSS Modules, Lucide | Proxy BFF em `/api/echoa/[...path]` + `echoaUpstream` para Server Components |
| **Backend** | ASP.NET Core (.NET 10 LTS), C#, OpenAPI | Monólito modular com ASP.NET Core Identity, cookies `HttpOnly` e CSRF (`X-CSRF-TOKEN`) |
| **Persistência** | PostgreSQL 18, EF Core 10 LTS, Npgsql | Schema dedicado, migrações versionadas e chaves Data Protection persistidas no banco |
| **Qualidade** | Node `node --test`, xUnit, Playwright, `@axe-core/playwright` | Suíte unitária, TestServer, integração PostgreSQL isolada, acessibilidade e E2E |
| **Deploy** | Vercel Services (`vercel.json`) + Docker (`Dockerfile.vercel`) + Neon | Região `gru1`, container não-root para a API e proteção por gateway |

---

## Módulos implementados

| Rota | Módulo | Funcionalidades principais |
|---|---|---|
| `/` | **Dashboard** | Saudação, jornada visual, estimativa de fluência atual, competências, plano diário adaptativo e insight da Echoa (com prévia demonstrativa em `Development`). |
| `/entrar` | **Autenticação** | Login (sem trava de tamanho na entrada), cadastro e redefinição de senha (mínimo de 8 caracteres), recuperação por código, proteção CSRF e distinção clara entre auth desativada e falha de rede. |
| `/licoes` e `/licoes/[activityCode]` | **Lições & Speaking** | Catálogo e sessões de Listening, Reading, Writing, Grammar, Vocabulary e prática guiada *repeat-after-me* de Speaking com gravação local opcional. |
| `/agenda` | **Agenda** | Plano semanal de estudos em UTC com acompanhamento por dia e retomada direta das atividades de hoje. |
| `/vocabulario` | **Vocabulário** | Baralho pessoal com criação de cards, revelação de significado, fila pendente e repetição espaçada determinística. |
| `/musicas` e `/musicas/[trackCode]` | **Músicas** | Catálogo original da Echoa, síntese instrumental local, leitura falada pelo navegador, destaque sincronizado de versos, exercício cloze, direitos por componente e salvamento no vocabulário. |
| `/tutor` | **Tutor IA** | Simulações locais em 3 etapas, limite de 1.000 caracteres, tokens de turno protegidos, redirecionamento de segurança determinístico e personalização opt-in via progresso recente. |
| `/evolucao` | **Evolução** | Histórico de 8 semanas, níveis de confiança por competência e evidências pontuadas (sem armazenar texto bruto de respostas). |
| `/metas` | **Metas** | Metas semanais configuráveis de minutos diários (5–240 min) e dias ativos (1–7 dias), integradas à geração de planos futuros. |
| `/conquistas` | **Conquistas** | Marcos de gamificação (atividades concluídas, sequências em UTC e XP acumulado) atribuídos de forma idempotente. |
| `/perfil` | **Perfil** | Edição de nome de exibição e idioma da interface (`pt-BR` / `en-US`), exportação JSON privada (`/api/v1/me/export`) e exclusão transacional da conta confirmada por senha. |

---

## Estrutura do repositório

```text
apps/
  api/Echoa.Api/              API ASP.NET Core, endpoints de saúde, auth e segurança
  web/                        Aplicação Next.js, proxy BFF, componentes UI e E2E Playwright
src/
  Echoa.Domain/               Entidades, estimativa adaptativa, espaçamento e regras de domínio
  Echoa.Application/          Casos de uso, catálogos originais, planejador e tutor local
  Echoa.Infrastructure/       EF Core DbContext, migrações, Identity e adaptadores de e-mail
tests/
  Echoa.Domain.Tests/         Testes unitários de domínio
  Echoa.Application.Tests/    Testes de aplicação
  Echoa.Api.IntegrationTests/ Testes TestServer (CSRF, cache, proxy, admin) e PostgreSQL isolado
docs/                         Arquitetura, decisões, contratos, QA, Vercel/Neon e backlogs
```

---

## Execução local (PowerShell)

### Pré-requisitos
- **Node.js 24 LTS** (`.nvmrc`) e **npm**
- **.NET SDK 10.0.405** (`global.json`)
- **Docker Desktop** (ou PostgreSQL 18 local dedicado)

### Passo a passo

1. Na raiz, copie `.env.example` para `.env` e defina `ECHOA_DB_PASSWORD` com uma senha local (não versione `.env`).
2. Inicie o PostgreSQL local:
   ```powershell
   docker compose up -d postgres
   ```
3. Em um terminal na raiz, inicie a API com seed opcional de demonstração (`Development` apenas):
   ```powershell
   $env:Echoa__SeedDemoData = 'true'
   $env:ECHOA_DEMO_PASSWORD = '<senha-local-forte>'
   dotnet run --project apps/api/Echoa.Api/Echoa.Api.csproj --launch-profile http
   ```
   Os links de confirmação e códigos de recuperação em `Development` são gravados localmente em `%TEMP%\echoa-dev-mail` (nenhum e-mail externo é enviado).
4. Copie `apps/web/.env.example` para `apps/web/.env.local` (com `ECHOA_API_URL=http://127.0.0.1:5068`) e inicie o frontend:
   ```powershell
   cd apps/web
   npm ci
   npm run dev
   ```
5. Acesse `http://localhost:3000`. Sem API ou banco configurados em `Development`, o Dashboard exibe uma prévia identificada como demonstração.

---

## Validação e testes

### Backend (.NET)

```powershell
# Compilar em Release
dotnet build Echoa.sln -c Release

# Testes unitários e de aplicação (sem banco)
dotnet test Echoa.sln -c Release --no-build --filter "FullyQualifiedName!~IntegrationTests"

# Testes de API em memória (CSRF, Cache-Control, Rate Limit, ForwardedHeaders, Admin Policy, HostedAuth config)
dotnet test tests/Echoa.Api.IntegrationTests/Echoa.Api.IntegrationTests.csproj -c Release --no-build --filter "FullyQualifiedName!~LearningApiOwnershipTests|FullyQualifiedName~HostedAuthDisabled|FullyQualifiedName~HostedAuthEnabled|FullyQualifiedName~HostedConfirmation"
```

Para executar a suíte completa de integração com banco real contra uma base PostgreSQL descartável e isolada chamada exatamente `echoa_integration_test`:

```powershell
$env:ECHOA_TEST_CONNECTION_STRING = "Host=127.0.0.1;Port=55432;Database=echoa_integration_test;Username=postgres;Password=<senha>"
dotnet test tests/Echoa.Api.IntegrationTests/Echoa.Api.IntegrationTests.csproj -c Release
```

### Frontend (`apps/web`)

```powershell
npm test                                    # Testes unitários Node (proxy BFF, idioma, tutor)
npm run typecheck                           # next typegen + tsc --noEmit
npm run lint                                # ESLint
npm run build                               # Build de produção Next.js
npx playwright test --grep-invert @authenticated  # Suíte E2E e acessibilidade (axe) sem banco
npm run test:e2e:authenticated              # Fluxo autenticado completo (requer API + DB)
```

### Integração contínua (CI)

O workflow [.github/workflows/ci.yml](.github/workflows/ci.yml) executa automaticamente em pushes e pull requests para `main`:
1. **`API build and tests`:** restore, auditoria NuGet, build Release, testes unitários/aplicação/integração com PostgreSQL 18.7 e geração do script idempotente de migrações EF.
2. **`Web checks`:** `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, `npm audit --omit=dev` e testes Playwright não autenticados.
3. **`Authenticated browser flow`:** sobe PostgreSQL 18.7 + API em Release com seed sintético e executa os testes `@authenticated` de ponta a ponta no Chromium.

---

## Variáveis de ambiente

### Desenvolvimento local
- **Raiz (`.env`):** `ECHOA_DB_PASSWORD`
- **Web (`apps/web/.env.local`):** `ECHOA_API_URL`
- **API (opcional em `Development`):** `Echoa__SeedDemoData`, `ECHOA_DEMO_PASSWORD`

### Produção / Preview (Vercel + Neon)
Consulte [docs/VERCEL_NEON.md](docs/VERCEL_NEON.md) e [docs/HOSTED_PREVIEW.md](docs/HOSTED_PREVIEW.md) para a lista completa. Em resumo:
- **Ativos em Produção no Vercel:** `ConnectionStrings__Echoa`, `Echoa__HostedAuth__PersistKeysInPostgres=true`, `Echoa__HostedAuth__KeyCertificatePfxBase64`, `Echoa__HostedAuth__KeyCertificatePassword`, `Echoa__HostedAuth__Enabled=true`, `Echoa__HostedAuth__RequireConfirmedEmail=false`, `Echoa__HostedAuth__PublicOrigin=https://echoa-two.vercel.app`, `Echoa__HostedAuth__GatewaySecret`, `ECHOA_GATEWAY_SECRET` e `Echoa__SeedDemoData=false`.
- **Pendente para habilitar confirmação e recuperação por e-mail:** parâmetros SMTP (`SmtpHost`, `SmtpPort`, `SmtpUsername`, `SmtpPassword`, `FromAddress`) e retorno de `Echoa__HostedAuth__RequireConfirmedEmail=true`.

---

## Documentação

- [AGENTS.md](AGENTS.md) — Regras de engenharia, fluxo de trabalho e política de branch única (`main`)
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Arquitetura, módulos e limites de integração
- [docs/DECISIONS.md](docs/DECISIONS.md) — Registro de decisões arquiteturais (ADRs)
- [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) — Estado atual e auditorias
- [docs/IMPLEMENTATION_BACKLOG.md](docs/IMPLEMENTATION_BACKLOG.md) e [docs/archive/EXECUTION_BACKLOG.md](docs/archive/EXECUTION_BACKLOG.md) — Backlog por fase e próximas ações
- [docs/QUALITY_REPORT.md](docs/QUALITY_REPORT.md) — Cobertura de testes, acessibilidade e limitações conhecidas
- [docs/VERCEL_NEON.md](docs/VERCEL_NEON.md) e [docs/HOSTED_PREVIEW.md](docs/HOSTED_PREVIEW.md) — Guia de deploy e ativação de contas hospedadas
