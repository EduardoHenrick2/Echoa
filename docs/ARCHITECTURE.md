# Echoa solution architecture

Updated 2026-12-10 from the approved master build prompt. This is the architecture baseline for a first English-language release; it is implemented incrementally and must stay consistent with deployed code.

## Decisions and constraints

- **Web:** Next.js, React, TypeScript, Tailwind CSS and a reusable component system.
- **API:** ASP.NET Core REST API in C# with explicit API versioning.
- **Persistence:** PostgreSQL with Entity Framework Core migrations.
- **Shape:** one deployable modular backend, not microservices. Keep the web app independently buildable and use documented HTTP contracts between frontend and API.
- **Runtime baseline:** .NET 10 LTS and EF Core 10 LTS are the supported LTS pairing. PostgreSQL 18 is the mature supported baseline while PostgreSQL 19 has only recently shipped; reassess provider support before upgrading. Next.js stable and compatible Node LTS versions must be pinned from official release/support sources when the app scaffold is committed.
- Redis, queues, object storage, hosted AI/speech, paid email, analytics SaaS, and production hosting are deferred until measurable requirements justify them. Do not create external resources or send learner data without review and authorization.
- English is the launch language; language identifiers belong in content and learning records so additional languages can be added later.

## System context

```mermaid
flowchart LR
  Learner[ Learner browser ] --> Web[ Next.js web app ]
  Admin[ Authorized admin browser ] --> Web
  Web -->|HTTPS / versioned JSON API| API[ ASP.NET Core modular monolith ]
  API --> App[ Application use cases ]
  App --> Domain[ Domain modules ]
  App --> Infra[ Infrastructure adapters ]
  Infra --> DB[(PostgreSQL)]
  Infra -. optional, gated adapters .-> Media[ Authorized media source ]
  Infra -. optional, gated adapters .-> AI[ Approved AI / speech provider ]
  API -. versioned, scoped contract .-> Rastro[ Rastro integration ]
```

Solid arrows are the local product path. Dotted integrations stay disabled or stubbed until the required access, rights, privacy terms, and cost are approved.

## Repository layout

```text
apps/
  web/                         Next.js routes, UI and web-side API client
  api/                         ASP.NET Core HTTP composition root
src/
  Echoa.Domain/                language-neutral domain rules and value objects
  Echoa.Application/           use cases, ports and authorization policies
  Echoa.Infrastructure/        EF Core, identity and external adapters
  Echoa.Modules.*/             optional module assemblies only if boundaries warrant them
tests/
  Echoa.Domain.Tests/
  Echoa.Application.Tests/
  Echoa.Api.IntegrationTests/
```

Start with a small number of projects; do not split every domain module into an assembly before dependency boundaries need enforcement. Keep database and transport types out of the Domain layer.

## Backend module boundaries

- **Identity & Profile:** accounts, sessions, preferences, privacy settings. Application identity is not a learning result.
- **Learning Catalog & Journey:** learning goals, plans, tracks, lessons, activities and learner-visible availability state.
- **Activity & Assessment:** attempts, answers, scoring rules, assessment results and idempotent result submission.
- **Learning Evidence & Proficiency:** immutable evidence events plus derived skill estimates, confidence and history.
- **Vocabulary & Review:** learner-owned vocabulary items, source context and spaced-review scheduling.
- **Media & Rights:** provider-neutral catalog references and explicit rights grants for playback, timed text, translation, derivative exercise and AI processing. No raw scraped media.
- **Tutor & Speech:** provider ports, consent/retention policy, prompt/evaluation boundaries and usage telemetry. Provider choice is infrastructure configuration, never a domain dependency.
- **Gamification:** XP, streaks, achievement definitions/awards and game level kept distinct from proficiency.
- **Administration:** separately authorized content/moderation operations and audit trail.
- **Rastro Integration:** explicit, versioned, read-only projection of approved learning summary fields; it does not own or recalculate learning rules.

Modules call one another through application interfaces or domain events handled inside the process. Begin synchronously; add a durable queue only when a measured workload or failure mode requires one.

## Authentication and authorization

Use ASP.NET Core Identity for the first-party account store, with password hashing, account lockout, email-confirmation and reset-token flows. Identity does not prove an email until a verified email adapter is configured. Do not ship production email through a console sink.

Prefer a same-origin production route: browser talks to Next.js; Next.js server routes proxy API requests to ASP.NET Core. Keep authentication material in HttpOnly, Secure, SameSite cookies; add CSRF protection to state-changing cookie-authenticated endpoints. The API must independently authorize user-owned resources, and admin actions require explicit role/policy checks. Restrict CORS to the development origin only when direct browser-to-API calls are used. No admin registration endpoint is exposed publicly.

Email delivery provider, public signup policy, MFA policy and production session invalidation need product/security review before launch; local development may use a clearly isolated development mail sink.

The initial ASP.NET Identity API is currently mapped only in Development. It requires confirmed email, uses HttpOnly/SameSite Strict cookies, and validates an antiforgery request token on state-changing identity calls. Its development-only mail sender writes confirmation/reset links to the operating system temp directory and never logs or transmits them. Production account endpoints stay disabled until a delivery adapter and public signup policy are approved.

Forwarded headers are disabled unless `Echoa:ReverseProxy:Enabled=true` and one or more exact IP literals are supplied under `Echoa:ReverseProxy:KnownProxies`. In that case, the API trusts only `X-Forwarded-For` and `X-Forwarded-Proto`, from those addresses, with a one-hop limit and symmetric headers. The middleware runs before HTTPS redirection, authentication, and rate limiting. `X-Forwarded-Host`, hostnames, and CIDR ranges are not accepted. Configure the selected platform's actual proxy addresses only after confirming its network path, that the proxy overwrites or safely normalizes incoming forwarded headers, and that the API origin cannot be reached through an unreviewed alternate path. The default configuration trusts none. The in-memory rate limiter remains per process and still needs a horizontal-scaling plan before production.

Example for an operator-controlled proxy with a stable address:

```json
{
  "Echoa": {
    "ReverseProxy": {
      "Enabled": true,
      "KnownProxies": ["10.0.0.10"]
    }
  }
}
```

## Event, background work and integrations

Write assessment attempts and resulting learning evidence transactionally. For the first release, process modest derived updates in the application request, with idempotency and retry-safe handlers. If email, scheduled reviews, media ingestion, AI evaluations or report generation later require asynchronous delivery, add a transactional outbox and a worker/queue as a separate decision. Do not add Redis solely as a cache or queue placeholder.

Store external identifiers and provenance, not copied audio/video or unlicensed lyrics. Each integration has a narrow adapter and data contract. Record provider, operation, latency, result class and estimated cost without prompt text, secrets, audio, or learner identifiers where aggregate IDs suffice.

## Observability and operations

Use structured console logs with correlation/request IDs, health/readiness endpoints, bounded metric labels, exception categories and redaction tests. Do not log passwords, auth tokens, raw audio, full conversations, or answer text. Document PostgreSQL backup/restore once a real deployment target and retention objectives are chosen; test restore in a non-production environment before claiming recoverability.

## Testing strategy

- Domain: deterministic unit tests for scoring, evidence aggregation, spaced review and achievement rules.
- Application: use-case tests with fake ports; authorization and idempotency cases.
- API: integration tests with isolated PostgreSQL (container when Docker works, otherwise disposable test DB) and migration-from-empty checks.
- Web: component accessibility tests, route/API contract cases and browser E2E on real flows/viewports.
- Integrations: contract tests with synthetic fixtures; never call paid/live providers in the default test suite.
- Security: dependency/secret checks, resource ownership tests, rate limiting and safe logging.

## Explicitly unresolved

Target ages/minors, account eligibility, commercial/subscription model, legal basis and retention periods, production email, AI/STT/TTS providers, song/text licensing, video API access/quota, deployment region, Rastro auth scheme, target scale and recovery objectives. These are release gates or require separately authorized external integrations.
