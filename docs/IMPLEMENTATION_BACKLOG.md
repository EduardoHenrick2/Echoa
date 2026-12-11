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
- [ ] Add registration, login/logout, confirmation and recovery flows with development mail sink; gate public production email on approved provider. (UI supports registration, login, confirmation link, code-based password reset and logout; PostgreSQL-backed tests also cover generic forgot-password responses, invalid/cross-account/replayed reset codes, and old-password rejection. Production registration/email remains disabled pending an approved mail provider and UX review.)

## Phase 4 — Design system and frontend shell

- [ ] Implement responsive tokens, reusable accessible components, navigation and page shells from the approved references. (Dashboard, signed-out lessons and authenticated activity catalog/session routes have been reviewed at narrow widths; mobile navigation keeps full accessible names, and activity controls have visible keyboard focus. Initial contrast review, progressbar semantics, computed text contrast plus complete available-tab traversal checks across authenticated routes, signed-out entry points and 401 states, and Music detail 503 retry are recorded in `QUALITY_REPORT.md`; Music catalog error recovery and screenshot-level contrast review remain.)
- [x] Create clean transparent brand assets preserving the approved E/wave logo; no screenshot crops as production assets. (`public/brand/echoa-mark.svg` is original vector artwork and is rendered through shared `EchoaBrand`/`EchoaMark` components.)
- [ ] Check mobile/tablet/desktop behavior, contrast, focus, reduced motion and light/dark decision. (Reduced motion, visible focus on all available Tab stops, computed text contrast on 12 authenticated routes plus signed-out/401 states, Dashboard footer contrast, Goals/Progress and Music-detail 503 retry, screen-reader progressbar semantics, Music keyboard playback and TTS failures, microphone-denial recovery, and all 12 routes at 334×796, 640×796, 768×1024, 1024×1024 and desktop width have browser regressions. Next review Music catalog loading/error states and screenshot-level/pseudo-element contrast.)

## Phase 5 — Dashboard and learning journey

- [ ] Implement data-backed greeting, daily plan, next activity, journey, separate proficiency/game metrics, six skill summaries and Echoa insight. (Dashboard creates a plan once per learner/day, recommends the next available activity, and displays the recorded streak and overall estimate when present. The anonymous development preview labels its illustrative metrics. Completing a linked activity opens the next lesson and Dashboard repairs stalled plans for today. Agenda reads the current UTC week. Overall estimate history still needs assessment data.)
- [x] Add an owner-scoped progress history view with weekly activity totals, skill estimate confidence and recent scored evidence. (API limits the recent history window, excludes answer text, and displays the provisional-estimate caveat.)
- [x] Seed clearly identified demo learner/content fixtures; no demo scores presented as production assessments. (Development-only seed and live PostgreSQL data verified; Dashboard labels it as demonstration.)

## Phases 6–7 — Competencies, activities, vocabulary

- [ ] Implement Listening, Speaking, Reading, Writing, Grammar and Vocabulary activity contracts and attempt lifecycle. (The daily plan can rotate across three original scored lessons for each of Listening, Reading, Writing, Grammar and Vocabulary. Speaking has three original repeat-after-me scenarios with optional browser-local recording, owner-scoped history and XP. Plans from 60 minutes include Speaking participation. Conversational feedback and pronunciation assessment remain open. Listening voice/accent coverage remains limited.)
- [ ] Persist answers/evidence idempotently and implement deterministic feedback for local content. (Only correctness and timing are persisted; raw answer text is discarded. Completion appends evidence transactionally; proficiency updates remain separate.)
- [x] Implement a documented spaced-review scheduler with deterministic unit tests and due queue. (Vocabulary card creation, owner-scoped due queue, idempotent grade-4 review persisted in PostgreSQL; next interval was one day. Original music-track vocabulary can now be added directly to the learner's review deck; ownership and duplicate behavior are covered by API integration checks.)

## Phase 8 — Music

- [ ] Implement provider-neutral catalog/playback/timed-text/exercise adapters and rights metadata. (Authenticated original demo catalog/detail APIs, local synthesized backing, browser/device spoken original lyrics, line highlighting, a persisted cloze attempt and contextual vocabulary are implemented; provider adapters and licensed timed source media remain.)
- [x] Start with original/demo material only. No scraping or copyrighted lyrics without separate rights. (Current catalog is original Echoa content; audio, lyrics, translation and AI-processing rights are declared separately.)
- [ ] Review YouTube API compliance, quota and required credentials before enabling any real provider.

## Phase 9 — AI tutor; Phase 10 — adaptive proficiency

- [ ] Implement tutor contract and synthetic fake, history context minimization, safety rules and telemetry redaction. (Local deterministic contract supports two original three-turn dialogues with stage-specific feedback, a 1,000-character input bound, stateless protected turn tokens, and fixed redirection for synthetic prompt-extraction, personal-detail and harmful-request cases. No conversation persistence/provider or scored learning evidence. Broader safety/privacy evaluation, personalization from authorized learner context and telemetry review remain.)
- [x] Implement evidence aggregation, uncertainty/confidence, bounded decimal updates and independently test them. (`adaptive-v1` requires three independent activity versions, down-weights repeats/old evidence, stores confidence/count, caps updates and leaves overall proficiency unchanged; heuristic is not psychometrically calibrated.)
- [ ] Approve age/minor, privacy, retention, international transfer and provider/cost policy before external LLM or speech data flow.

## Phase 11 — Gamification

- [ ] Add XP ledger, game levels, streak rules and achievement awards separately from proficiency with idempotent rules. (XP append-only is awarded once per completed attempt; levels derive per 100 lifetime XP; current streak counts unique consecutive UTC activity dates and preserves a streak through the day after the last activity. First-activity, three-day streak and 100-XP achievements are uniquely awarded and visible on `/conquistas`; broader achievement families remain open.)

## Phase 12 — Administration and Rastro integration

- [ ] Build admin surfaces with separate permissions/audit.
- [ ] Define Rastro identity linkage and authentication; publish a versioned, scoped read-only progress contract.

## Phases 13–14 — Security, performance and production readiness

- [ ] Threat model, abuse/rate controls, dependency/secret scan, resource-level auth checks, privacy export/deletion. (Development Identity routes use a 30-per-minute fixed-window limit per IP and route; limiter state is per process and trusted-proxy deployment configuration remains open. Authenticated no-store JSON export and password-confirmed transactional account deletion are implemented and covered against isolated accounts.)
- [ ] Measure performance and add cache/queue/storage only for a proved bottleneck/use case.
- [ ] Complete E2E, responsive, accessibility, migration/restore and recovery checks.
- [ ] Production hosting, paid services and deployment require separate authorization.

## Immediate next task

Phase 0 findings are recorded in `docs/audits/INITIAL_ENVIRONMENT_AUDIT.md` (an initial snapshot; current environment is in `PROJECT_STATUS.md`). SDK/dependency setup, isolated PostgreSQL tests and profile export/deletion proxy fixes are complete. Tutor opt-in, authenticated browser-to-API, export/deletion, keyboard flow, visible focus, labels and reduced-motion behavior have Playwright coverage against synthetic users and the isolated `echoa_integration_test` database. The two-user browser test registers and confirms a temporary synthetic learner locally, verifies distinct profile/progress/export and a foreign-attempt 404, then deletes both test accounts and its local confirmation message. Dashboard footer contrast now has a measured browser regression, and Goals, Progress and Music detail errors plus skill bars have retry, keyboard and screen-reader regression checks. Authenticated Playwright traverses all available Tab stops and checks computed text contrast on Dashboard, Agenda, Evolution, Goals, Vocabulary, Music catalog/detail, Achievements, Tutor, Profile, lesson catalog and a lesson session. A second anonymous browser context checks Dashboard sign-in, login, Agenda, Evolution, Goals and lesson-catalog 401 states. Music playback starts and stops with Enter and updates its polite lyric region. Music playback and Speaking reference TTS failures are simulated via `SpeechSynthesisUtterance.onerror`; both show accessible errors, the Music control recovers to its start state, and Speaking remains usable through reading. A denied microphone request is simulated by replacing `getUserMedia` with a `NotAllowedError`; the UI announces that recording is unavailable, keeps practice available and records participation without audio. No physical media device is accessed. All 12 authenticated routes have been checked at 334×796, 640×796, 768×1024 and 1024×1024 plus desktop width; every available Tab stop remained keyboard-traversable with visible focus, no horizontal overflow appeared, and the text scan reported no threshold failures. The scan skips decorative marks other than the Music cover label and samples parsed CSS gradient stops; it does not evaluate pseudo-elements, border contrast, screenshots/pixels or color-blended overlays. A low-contrast label on the Music cover was raised from 3.63:1 to 5.97:1. Next review Music catalog loading/error states and continue screenshot-level/pseudo-element contrast review. Keep existing databases untouched. Approved external providers and Rastro integration remain open.
