# Implementation backlog

The product prompt authorizes the full build and orders work in phases. Keep this queue linked to actual commits and validation; do not report a phase complete from documents alone.

## Phase 1 — Audit and architecture

- [x] Audit empty remote, Git branch, identity and working tree.
- [x] Review supplied dashboard images and record the conflict between wireframe music widgets and the explicit no-music-on-dashboard rule.
- [x] Define stack, modular monolith boundaries, auth/data-flow principles, test strategy and external integration gates.
- [x] Commit/push architecture, data, API and AI system decisions with individual traceable commits.

## Phase 2 — Foundation and infrastructure

- [x] Create Next.js/React/TypeScript/Tailwind app with stable pinned dependencies and UI quality scripts.
- [x] Create ASP.NET Core API and Domain/Application/Infrastructure projects targeting .NET 10 LTS / EF Core 10 LTS.
- [x] Add PostgreSQL 18 local container configuration. Docker Compose config parses and PostgreSQL 18.7 ran healthy locally on port 5433 because 5432 was occupied.
- [ ] Add health/readiness, configuration validation, structured safe logging and OpenAPI. (Liveness/readiness work; database connection options validate on startup; compact JSON console logs are enabled with Identity logs restricted to warnings and errors; OpenAPI is available in development and explicitly configurable in production. Production logging/proxy review remains.)
- [x] Add CI that runs the existing web/API checks and migration script generation. (Dependency audit runs for web production dependencies; secret scanning depends on GitHub repository settings.)
- [x] Run and record web/backend builds and baseline tests.

## Phase 3 — Persistence, authentication and users

- [ ] Add initial Identity schema and EF migration; fresh database and upgrade tests. (All six migrations applied successfully to a new PostgreSQL 18.7 database and EF reports no pending model changes; repeatable upgrade/restore tests remain.)
- [x] Implement protected profile/preferences endpoints and resource ownership tests. (`GET`/`PATCH /api/v1/me` and `/perfil` are implemented; authenticated profile isolation, vocabulary ownership and activity-attempt ownership are covered by PostgreSQL-backed API tests.)
- [ ] Add registration, login/logout, confirmation and recovery flows with development mail sink; gate public production email on approved provider. (UI supports registration, login, confirmation link, code-based password reset and logout with 8-character password policy on register/reset and unrestricted login; disabled/unavailable hosted auth is distinguished from network errors. Hosted Production `https://echoa-two.vercel.app` now runs `Echoa__HostedAuth__Enabled=true` with `RequireConfirmedEmail=false`, `PublicOrigin`, matching `GatewaySecret`/`ECHOA_GATEWAY_SECRET`, and gateway-authenticated TLS-terminated scheme handling; direct registration, cookie login, all authenticated modules, and `DELETE /api/v1/me` are verified live, while email confirmation and password recovery fail closed with `503` until transactional SMTP credentials are configured and `RequireConfirmedEmail=true` is restored.)

## Phase 4 — Design system and frontend shell

- [ ] Implement responsive tokens, reusable accessible components, navigation and page shells from the approved references. (Dashboard, signed-out lessons and authenticated activity catalog/session routes have been reviewed at narrow widths; mobile navigation keeps full accessible names, and activity controls have visible keyboard focus. Initial contrast review, progressbar semantics, computed text contrast plus complete available-tab traversal checks across authenticated routes, signed-out entry points and 401 states, and Music detail 503 retry are recorded in `QUALITY_REPORT.md`; Music catalog error recovery, screenshot-level review and Evolution load/error title are covered by regressions. The user has requested a future 2D/pixelated redesign; detailed references from another machine are pending.)
- [x] Create clean transparent brand assets preserving the approved E/wave logo; no screenshot crops as production assets. (`public/brand/echoa-mark.svg` is original vector artwork and is rendered through shared `EchoaBrand`/`EchoaMark` components.)
- [ ] Check mobile/tablet/desktop behavior, contrast, focus, reduced motion and light/dark decision. (Reduced motion, visible focus on all available Tab stops, computed text contrast on 12 authenticated routes plus signed-out/401 states, Dashboard footer contrast, Goals/Progress and Music-detail/catalog 503 retry, screen-reader progressbar semantics, Music keyboard playback and TTS failures, microphone-denial recovery, and all 12 routes at 334×796, 640×796, 768×1024 and 1024×1024 have browser regressions. Screenshot review covered login, anonymous Dashboard, Music loading on mobile, loaded catalog on desktop, authenticated Dashboard/journey on desktop, 334px and 768px, Grammar active/feedback/completed states at 334px, and Music detail/player at 334px. The wrapped playback label was fixed and now has a single-line/no-overflow browser regression. CSS inspection found no text generated by pseudo-elements. Mobile Goals/Evolution loading, 503 and recovered states were reviewed at 334px; Evolution lacked a page heading during loading/errors, so its title and context now remain visible in those states with 401/503 regression assertions. The visual regression follow-up and current design direction are documented in `docs/DECISIONS.md`. Next import the 2D/pixelated design references from the other machine, write the new visual specification and then implement the redesign.)

- [x] Redesign the visual system toward a flatter 2D/pixelated style using the approved reference assets (`docs/design-references/`). (Implemented across Dashboard, Lessons, Vocabulary, Music, Tutor, Evolution, Goals, Achievements, Profile, Agenda, and Auth; `public/brand/echoa-mark.svg` orientation fixed to E + right-radiating sound waves.)

## Phase 5 — Dashboard and learning journey

- [ ] Implement data-backed greeting, daily plan, next activity, journey, separate proficiency/game metrics, six skill summaries and Echoa insight. (Dashboard creates a plan once per learner/day, recommends the next available activity, and displays the recorded streak and overall estimate when present. The anonymous development preview labels its illustrative metrics. Completing a linked activity opens the next lesson and Dashboard repairs stalled plans for today. Agenda reads the current UTC week. Overall estimate history still needs assessment data.)
- [x] Add an owner-scoped progress history view with weekly activity totals, skill estimate confidence and recent scored evidence. (API limits the recent history window, excludes answer text, and displays the provisional-estimate caveat.)
- [x] Seed clearly identified demo learner/content fixtures; no demo scores presented as production assessments. (Development-only seed and live PostgreSQL data verified; Dashboard labels it as demonstration.)

## Phases 6–7 — Competencies, activities, vocabulary

- [ ] Implement Listening, Speaking, Reading, Writing, Grammar and Vocabulary activity contracts and attempt lifecycle. (The daily plan can rotate across four original scored Listening lessons and three each for Reading, Writing, Grammar and Vocabulary. Speaking has three original repeat-after-me scenarios with optional browser-local recording, owner-scoped history and XP. Plans from 60 minutes include Speaking participation. Conversational feedback and pronunciation assessment remain open. Listening voice/accent coverage remains limited.)
- [ ] Persist answers/evidence idempotently and implement deterministic feedback for local content. (Only correctness and timing are persisted; raw answer text is discarded. Completion appends evidence transactionally; proficiency updates remain separate.)
- [x] Implement a documented spaced-review scheduler with deterministic unit tests and due queue. (Vocabulary card creation, owner-scoped due queue, idempotent grade-4 review persisted in PostgreSQL; next interval was one day. Original music-track vocabulary can now be added directly to the learner's review deck; ownership and duplicate behavior are covered by API integration checks.)

## Phase 8 — Music

- [ ] Implement provider-neutral catalog/playback/timed-text/exercise adapters and rights metadata. (Authenticated original demo catalog/detail APIs, local synthesized backing, browser/device spoken original lyrics, line highlighting, a persisted cloze attempt and contextual vocabulary are implemented; provider adapters and licensed timed source media remain.)
- [x] Start with original/demo material only. No scraping or copyrighted lyrics without separate rights. (Current catalog is original Echoa content; audio, lyrics, translation and AI-processing rights are declared separately.)
- [ ] Review YouTube API compliance, quota and required credentials before enabling any real provider.

## Phase 9 — AI tutor; Phase 10 — adaptive proficiency

- [ ] Complete Tutor safety/privacy evaluation and policy. The local deterministic contract supports two original three-turn dialogues, bounded inputs, protected turn tokens, default-off per-reply owner-scoped progress summaries, fixed-response personalization, and phrase-based safety/scope redirects. No conversation persistence/provider or scored learning evidence. Application/E2E coverage and telemetry configuration review pass; pattern matching remains limited, while broader safety/privacy evaluation and future-provider policy remain open.
- [x] Implement evidence aggregation, uncertainty/confidence, bounded decimal updates and independently test them. (`adaptive-v1` requires three independent activity versions, down-weights repeats/old evidence, stores confidence/count, caps updates and leaves overall proficiency unchanged; heuristic is not psychometrically calibrated.)
- [ ] Approve age/minor, privacy, retention, international transfer and provider/cost policy before external LLM or speech data flow.

## Phase 11 — Gamification

- [x] Add XP ledger, game levels, streak rules and achievement awards separately from proficiency with idempotent rules. (XP is append-only and awarded once per completed attempt; levels derive per 100 lifetime XP; streaks count unique consecutive UTC activity dates and are preserved through the day after the last activity. The catalog now includes first activity, 10 activities, 3/7-day streaks and 100/500-XP milestones. Thresholds and ordering are domain-tested; database-backed award uniqueness and replay are covered by the existing PostgreSQL suite, pending rerun on the current workstation.)

## Phase 12 — Administration and Rastro integration

- [ ] Complete the admin authorization and audit foundation. Identity role services and the `EchoaAdmin` policy are registered; it requires an authenticated admin claim and rechecks current server-side membership to reject stale/forged claims. In-memory tests pass. PostgreSQL grant/revoke/current-authorization regression is authored and awaits the isolated DB run. Trusted out-of-band role provisioning/revocation, endpoint-level 401/403/provisioned-access and claim-escalation tests, and transactional append-only audit events remain open. Follow `docs/ADMINISTRATION_DESIGN.md`; do not expose learner search or mutation in the foundation.
- [ ] Define Rastro identity linkage and authentication; publish a versioned, scoped read-only progress contract.

## Phases 13–14 — Security, performance and production readiness

- [ ] Threat model, abuse/rate controls, dependency/secret scan, resource-level auth checks, privacy export/deletion. (Development Identity routes use a 30-per-minute fixed-window limit per IP and route; limiter state is per process and trusted-proxy deployment configuration remains open. Authenticated no-store JSON export and password-confirmed transactional account deletion are implemented and covered against isolated accounts.)
- [ ] Measure performance and add cache/queue/storage only for a proved bottleneck/use case.
- [ ] Complete E2E, responsive, accessibility, migration/restore and recovery checks.
- [ ] Production hosting, paid services and deployment require separate authorization.

## Immediate next task

Hosted login and direct registration are live and verified on Production (`https://echoa-two.vercel.app`, deployment `dpl_Hr4nJ1nEb58udMv5qTtA6sQRuzKe`) using Neon Postgres with `Echoa__HostedAuth__RequireConfirmedEmail=false` and gateway-authenticated HTTPS awareness. Next: confirm CI green on `main` (including PostgreSQL 18.7 `LearningApiOwnershipTests` and `@authenticated` Playwright flow), optionally remove the 5 unused `EchoaOwnerAccess__*` / `ECHOA_OWNER_*` env vars from Vercel Production once approved, configure transactional SMTP (`SmtpHost`, `SmtpPort`, `SmtpUsername`, `SmtpPassword`, `FromAddress`) to restore `RequireConfirmedEmail=true` and password recovery in Preview then Production, and close remaining operational checks (backup/restore RPO/RTO, trusted proxy/rate-limiting across instances, manual screen-reader QA). See [HOSTED_PREVIEW.md](HOSTED_PREVIEW.md) and [VERCEL_NEON.md](VERCEL_NEON.md).

External services and licensed media, production email/AI, Rastro integration, production deployment, and merge to `main` remain gated as already recorded above.
