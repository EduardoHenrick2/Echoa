# Engineering decisions

Record durable choices with date, status, context, decision, and consequences. Product scope from the master build prompt is approved; vendor access, commercial/legal policy, and launch behavior that the prompt leaves open are not inferred here.

## 2026-12-11 — Trust forwarded headers only from explicitly configured proxy IPs

- **Status:** Accepted and implemented; no proxy is enabled by default.
- **Context:** The API rate limiter partitions by `RemoteIpAddress`, and HTTPS redirection consumes `Request.Scheme`. Behind a TLS-terminating proxy, both values require forwarded headers. Trusting arbitrary forwarded headers would permit client IP and scheme spoofing, and the deployment topology has not yet been selected.
- **Decision:** Add opt-in `Echoa:ReverseProxy:Enabled` plus exact `Echoa:ReverseProxy:KnownProxies` IP addresses. Invalid or missing addresses fail startup when enabled. Process only forwarded-for and forwarded-proto, one symmetric hop, before HTTPS redirection, authentication, and rate limiting. Never process forwarded-host. Keep the feature disabled without explicit configuration.
- **Consequences:** The selected host's proxy addresses and header behavior must be verified before enabling this in production. The existing in-memory limiter remains per process and is not safe to describe as horizontally shared. Focused middleware tests use TestServer and synthetic addresses without a database.

## 2026-12-11 — Keep Rastro sharing as an unimplemented, consent-gated proposal

- **Status:** Proposed; implementation blocked on product/privacy and security decisions.
- **Context:** Echoa contains skill estimates, a separate overall proficiency estimate, scored evidence, weekly progress, a gamification streak, and achievement awards. These fields have different meanings and privacy implications. The Rastro authentication scheme remains unresolved.
- **Decision:** Prepare a versioned, read-only, on-demand projection proposal. Keep Echoa authoritative for scoring and learning rules. Require explicit, scoped, revocable consent and a dedicated opaque subject mapping. Do not claim study hours or present provisional estimates as CEFR/standardized assessment. Do not build an endpoint, sync worker, credential, or external account until release gates are approved.
- **Consequences:** `docs/integrations/RASTRO_READ_ONLY_CONTRACT_PROPOSAL.md` distinguishes available data from unsupported claims and implementation gates. Runtime behavior is unchanged; no database or external service was accessed.

## 2026-12-10 — Use a modular monolith for the first release

- **Status:** Accepted.
- **Context:** The master build prompt specifies Next.js, ASP.NET Core, PostgreSQL and advises against microservices without a concrete need.
- **Decision:** Keep a separately buildable Next.js web app and a layered ASP.NET Core modular monolith with Domain, Application, Infrastructure and API responsibilities. Use HTTP contracts across the web/API boundary and application interfaces/domain events inside the backend.
- **Consequences:** Initial operations are simpler; module boundaries, data ownership and explicit contracts still allow later extraction if measured needs justify it.

## 2026-12-10 — Pin development to supported LTS server components

- **Status:** Accepted for initial implementation; verify exact patch versions when package manifests are created.
- **Context:** .NET 11 is newly released STS, while .NET 10 and EF Core 10 are LTS. PostgreSQL 19 has just shipped; an established supported major is safer until driver compatibility is verified.
- **Decision:** Target .NET 10 LTS / EF Core 10 LTS and PostgreSQL 18 initially. Pin a current stable Next.js release that supports the installed Node LTS. Do not pin guessed versions or broadly update packages.
- **Consequences:** Favor support window and ecosystem maturity over the newest major release; review supported releases before each upgrade.

## 2026-12-10 — Keep learning evidence and game progression separate

- **Status:** Accepted.
- **Context:** The product prompt explicitly distinguishes XP, game level and language proficiency.
- **Decision:** Store XP/achievements independently from evidence-backed proficiency estimates and confidence. Activity completion alone cannot increase proficiency.
- **Consequences:** Progress UI must label game rewards and assessed learning separately; the estimation algorithm needs independent tests and versioning before use.

## 2026-12-10 — Require rights at each media-use layer

- **Status:** Accepted.
- **Context:** Video embedding does not establish rights to display, synchronize, translate, adapt lyrics or send them to AI.
- **Decision:** Model playback, timed text, translation, derivative exercises and AI processing as separately granted uses. Use original or documented licensed demo content. Keep third-party media adapters disabled until access/rights are confirmed.
- **Consequences:** No scraping or implied song catalog; production Music launch depends on documented licenses and API compliance.

## 2026-12-10 — No external personal-data integrations by default

- **Status:** Accepted.
- **Context:** The product may process account details, learner records, text, voice and conversations. The target age, lawful basis, retention and provider terms are unknown.
- **Decision:** Provide provider ports and synthetic/local development fakes. Do not send learner data to hosted AI, speech, email, analytics or storage services without a documented privacy review and specific authorization.
- **Consequences:** Real tutor, speech, email, verification and recovery integrations remain gated; the domain can be developed and tested with local fakes.

## 2026-12-10 — Original local-only music demonstration

- **Status:** Accepted for the initial demo slice.
- **Context:** The approved product requires a music-learning experience, while third-party catalogs, media rights and provider credentials remain unapproved.
- **Decision:** Provide one original Echoa verse, a locally synthesized instrumental backing, browser/device spoken lyrics, a cloze attempt and contextual vocabulary. Store separate rights metadata for audio, lyrics, translation and AI processing. Do not call a third-party media catalog or use unlicensed lyrics.
- **Consequences:** The demo proves the learning flow without implying a licensed catalog integration. Browser speech synthesis may rely on a voice supplied by the user's device/browser; terms and availability vary. Production playback providers and recorded media require a separate review.

## 2026-12-11 — Prepare a 2D pixel-art visual redesign

- **Status:** Superseded by the supplied-reference decision below.
- **Context:** At the original handoff, the approved images were not present in that checkout, so the visual specification was intentionally deferred rather than guessed.
- **Decision:** The original decision was to wait for the references, then inspect them before selecting a palette, pixel scale, component style or layout. The user later supplied them in this chat; the first Dashboard slice and shared pixel system are recorded in the subsequent decisions.
- **Consequences:** This remains as a record of the earlier handoff state. The visual direction and implementation are now documented below; the missing-reference blocker no longer applies.

## 2026-12-11 — Use supplied dashboard references for the first visual slice

- **Status:** Accepted for the Dashboard visual pass.
- **Context:** The user supplied the primary pixel-art Dashboard reference and a supplementary retro wireframe in this session. They are now stored in `docs/design-references/` so future reviews use the same source material.
- **Decision:** Treat the first image as the Dashboard hierarchy/art direction and the second as a secondary source for compact retro details. Do not reproduce the second image's music player, cassette, portrait, or album-art elements in the Dashboard. Preserve the existing Echoa E/wave mark and companion character. Authenticated journey/proficiency visuals must use real learner estimates and must not invent milestone history.
- **Consequences:** The Dashboard can now be compared directly with the supplied design. The implementation remains a responsive data-backed product screen; the reference screenshots are documentation only, never shipped as page artwork.

## 2026-12-11 — Consolidate shared pixel interface primitives

- **Status:** Accepted for incremental frontend implementation.
- **Context:** The Dashboard pixel treatment is implemented, and the next ready screen is the existing Lessons catalog. The API catalog contains published activity content and difficulty/practice metadata, but does not include a learner's per-activity attempt history.
- **Decision:** Keep a single shared CSS token source and provide reusable panel, button, progress, badge, icon, section-header and loading/empty/error primitives. Apply them to Lessons while keeping its existing routes and API behavior. Filter only by skills returned from the API, and direct learners to Evolution for evidence-backed progress. Do not invent item completion or progress percentages until a learner-scoped API contract supports them.
- **Consequences:** Visual treatment can be expanded screen by screen without duplicating primitives. `/licoes/[activityCode]` and the activity APIs remain unchanged; progress details stay in Evolution for now.

## 2026-12-11 — Apply shared pixel system to Vocabulary

- **Status:** Accepted and implemented incrementally.
- **Context:** `/vocabulario` already provides a learner-owned review queue, word creation, recall grades and deterministic next-review intervals. These data and interaction rules must remain the source of truth while its presentation joins the new visual system.
- **Decision:** Reuse shared panels, section headings, badges, buttons and loading/empty/error states in Vocabulary. Keep the existing review and card endpoints, CSRF and idempotency behavior; present only the returned due queue and the learner's submitted grades. Keep the review queue first on narrow screens and preserve visible keyboard focus.
- **Consequences:** Vocabulary now shares the Echoa pixel frame and token vocabulary without changing the spaced-repetition model or implying proficiency progress from recall grades.

## 2026-12-11 — Apply shared pixel system to Music catalog

- **Status:** Accepted and implemented incrementally.
- **Context:** The original Music catalog is backed by the local original-track API and identifies rights and tempo. Playback, listening, lyrics and vocabulary exercises live on the separate track-detail route.
- **Decision:** Apply shared header, panel, badge, button and loading/empty/error primitives to `/musicas`; keep rights and tempo metadata, original-demo artwork treatment and routes. Do not pull track playback or content onto Dashboard, call an external media service, or alter licensing policy.
- **Consequences:** The catalog shares the current Echoa frames and responsive behavior. Track detail remains the next Music route to review independently.

## 2026-12-11 — Apply shared pixel system to Music track detail

- **Status:** Accepted and implemented incrementally.
- **Context:** `/musicas/[trackCode]` owns original local playback, lyrics, the Listening cloze attempt, vocabulary saving and separate rights/source metadata. Those behaviors and their data contracts must remain intact while the route adopts the shared visual language.
- **Decision:** Use the shared pixel panels, section headers, buttons, badges and loading/error states with route-scoped responsive layout. Preserve browser-synthesized backing and speech, existing CSRF-protected attempt/vocabulary calls, original lyrics and rights details. Do not introduce an external media source or change API/database contracts.
- **Consequences:** The player and study areas share the common Echoa frames while retaining their route-specific behavior. Tutor is the next screen in the incremental visual review.

## 2026-12-11 — Integrate the Tutor with the shared pixel system

- **Status:** Accepted and implemented as a visual slice.
- **Context:** `/tutor` already contains two fixed, original English role-play scenarios, corrections, a bounded composer, retryable API errors and explicit opt-in learner context. Its frontend behavior and local-only provider boundaries must remain in place during visual work.
- **Decision:** Frame the existing Tutor view with shared Pixel UI components and tokens, keep the local synthetic/demo label visible, and reuse the Dashboard's Echoa mascot through a shared component. Do not change dialogue, endpoints, context consent, retention or provider configuration.
- **Consequences:** Tutor now shares the same square pixel frames and responsive controls as Dashboard and Music. The functionality remains deterministic and local; progress context remains opt-in. Continue the visual review at Evolution.

## 2026-12-11 — Redesign Evolution from evidence-backed progress

- **Status:** Accepted and implemented as a visual slice.
- **Context:** `GET /api/v1/progress` provides eight weeks of scored evidence counts, up to 500 evidence records, six latest per-skill estimates and a small recent-evidence list. It does not provide an overall score, a proficiency time series, CEFR level, or activity identifiers for the recent records.
- **Decision:** Show weekly scored evidence separately from current per-skill estimates. Keep unavailable estimates distinct from numeric zero and explain the estimator's minimum three distinct activity code/version observations, provisional 0–10 scale, and lack of CEFR calibration. Identify capped history and avoid implying that participation or completion proves mastery. Preserve existing authentication, retry, and endpoint behavior; make no API or database changes.
- **Consequences:** `/evolucao` reflects the current contract without fabricating a general score, trend, CEFR band, activity links, or missing estimates. The mixed `IMPLEMENTATION_BACKLOG.md` remains pending integration because it still contains staged and unstaged Tutor work; it was deliberately excluded from this slice.

## 2026-12-11 — Apply the shared pixel system to Goals

- **Status:** Accepted and implemented as a visual slice.
- **Context:** `/metas` reads learner-owned UTC goal progress and updates daily minutes/weekly active-day targets through the existing CSRF-protected API. The view must not imply that goals are proficiency scores.
- **Decision:** Use the shared pixel header, panels, buttons, badges and progress semantics while preserving the same goal fields and endpoint. Keep the heading visible during loading/errors, send 401 learners to sign-in, provide keyboard retry for temporary load errors, and distinguish unset targets from zero progress. Apply saved targets immediately from the existing PUT response without an unnecessary GET.
- **Consequences:** The screen uses the current API and UTC accounting without changing persistence, XP or proficiency. Dedicated E2E covers the save contract, CSRF, six viewports, 401, 503 retry and no-target state.

## 2026-12-11 — Apply the shared pixel system to Achievements

- **Status:** Accepted and implemented as a visual slice.
- **Context:** `/conquistas` receives the learner-scoped achievement catalog and each award's `earnedAt` timestamp. It should distinguish earned from pending milestones without turning XP or award count into a proficiency score.
- **Decision:** Use shared Echoa branding and Pixel UI components, calculate only the earned/catalog count from API data, preserve the award descriptions and dates, and state that gamification is not a proficiency measure. Keep 401 sign-in separate from retryable errors; add a true empty state and keyboard retry without changing the API or award rules.
- **Consequences:** The screen reflects existing idempotent award records and catalogs only. Synthetic browser coverage checks six viewports, overflow, 401, 503 retry and the empty catalog.

## 2026-12-11 — Apply the shared pixel system to Profile

- **Status:** Accepted and implemented as a visual slice.
- **Context:** `/perfil` supports display-name/interface-language updates, read-only learning language, data export, logout and password-confirmed account deletion. These controls manage personal data and must retain the current same-origin API, CSRF and confirmation behavior.
- **Decision:** Use the shared Echoa frame and Pixel UI while keeping all current profile fields and actions. Preserve confirmation before permanent deletion, retain the API's password and CSRF checks, keep sign-in separate from retryable load failures, and expose a keyboard retry without changing backend behavior.
- **Consequences:** Profile presentation changes without changing authentication, data export/deletion or account persistence. Synthetic E2E intercepts every mutation/download and covers six viewport widths, CSRF, keyboard retry and the explicit deletion confirmation; no account or database is used.

## 2026-12-11 — Apply the shared pixel system to Authentication

- **Status:** Accepted and implemented as a visual slice.
- **Context:** `/entrar` contains sign-in, registration, password recovery/reset and password-setting flows. The visual update must preserve the existing CSRF-protected API calls, payloads and user-facing status messages.
- **Decision:** Use the shared Echoa brand and Pixel UI primitives with responsive form styling. Keep password constraints, generic login failure handling, registration/recovery steps and the Development local-mail notice. Make no API or backend environment changes.
- **Consequences:** The authentication screen adopts the shared design without changing account behavior. Synthetic E2E verifies six viewport widths and intercepted registration, recovery and login flows. Production auth/email readiness remains governed by existing backend configuration and deployment gates.

## 2026-12-11 — Apply the shared pixel system to Lesson activity sessions

- **Status:** Accepted and implemented as a visual slice.
- **Context:** Lesson sessions record learner attempts, answers and completion through CSRF-protected endpoints. Listening content is spoken by the browser's speech synthesis and must remain local to the learner's device.
- **Decision:** Use shared Pixel UI for the activity header, optional audio controls, question, answer, feedback and completion states. Preserve the current attempt, answer and completion endpoints, idempotency key behavior and privacy notice; do not add microphone capture or send audio.
- **Consequences:** Activity sessions gain a responsive pixel layout without changing grading or evidence rules. Synthetic production E2E covers six viewport widths and the intercepted CSRF-protected attempt flow. The separate Agenda WIP remains untouched pending a safe handoff.

## 2026-12-11 — Add axe accessibility checks to Playwright

- **Status:** Accepted and implemented as an automated smoke-test layer.
- **Context:** Existing keyboard-focus and contrast checks did not scan complete rendered pages for common WCAG A/AA issues.
- **Decision:** Add `@axe-core/playwright` as a development dependency. Scan ten representative public/learner-facing routes, six authentication form states, and the initial, answer, feedback and completion states of the authenticated lesson session. Use intercepted synthetic responses for the non-authenticated screen smoke and the existing isolated authenticated-browser CI job for the lesson session.
- **Consequences:** The first scans identified four real name/link-cue issues, which were fixed and rescanned. Keep manual review, assistive technology, remaining state coverage and non-Chromium browsers as open QA gates.

## 2026-12-12 — Prevent storage of API responses

- **Status:** Accepted and implemented.
- **Context:** Learner-owned profile, plan, progress, vocabulary and practice responses are served from `/api/v1`. Several handlers already set `private, no-store`, but the directive was inconsistent across the API and could be absent on authentication errors or future routes.
- **Decision:** Set `Cache-Control: private, no-store` centrally for every `/api/v1` response at response start, before the Development CORS middleware, regardless of endpoint outcome or existing route-level directive. Keep generated OpenAPI outside this path.
- **Consequences:** API responses are not stored by browsers or intermediary caches, including 401/404/503 responses. The Next.js `/api/echoa` proxy also enforces the same directive on upstream, blocked-route and unavailable responses. This policy does not control caching of Next.js pages or non-API resources. Focused TestServer and mocked-proxy coverage verify representative responses without a database.

## 2026-12-12 — Use the saved profile preference for interface language

- **Status:** Implemented for PT-BR and en-US interface copy.
- **Context:** The API already persists `preferredUiLanguage`, but interface labels, document language, and route states were hardcoded in Portuguese.
- **Decision:** Add a client language provider and route-level dictionaries driven by the authenticated profile's existing preference. Profile changes update the current interface immediately. Default to PT-BR when the preference is unavailable and set the document `lang` from the provider after hydration. Keep learning content, authored music data, Tutor responses, and learner-created vocabulary in their source/content language in this slice.
- **Consequences:** No API schema or database migration is needed. Server-rendered HTML still begins with PT-BR before client hydration; the synthetic browser test verifies the hydrated document language and persisted preference across reload. Review translations and consider server-rendered locale resolution as follow-up work.

## 2026-12-12 — Partition Identity rate limits by resolved endpoint

- **Status:** Implemented; limiter state remains process-local.
- **Context:** The fixed-window Identity policy previously keyed partitions by the raw request path. Endpoint routing is case-insensitive, so case variants could reach the same handler while creating distinct per-process limiter partitions.
- **Decision:** Keep the existing per-IP, per-endpoint 30-per-minute policy, but use the resolved endpoint display name as the partition path key. Use an uppercased request path only as a fallback when endpoint metadata is absent. Add an isolated TestServer regression proving case variants share the same limit.
- **Consequences:** Case-only path variation no longer bypasses the local endpoint limit or creates new partitions. This does not make the in-memory limiter shared across API replicas; production still needs a topology-specific distributed rate-limit decision.

## 2026-12-14 — Support optional hosted email confirmation and gateway-authenticated TLS scheme

- **Status:** Accepted and deployed in Production (`https://echoa-two.vercel.app`).
- **Context:** Hosted Production (`echoa-two.vercel.app`) previously pointed to an older owner-only branch deployment, while `main` required SMTP settings at startup whenever `Echoa:HostedAuth:Enabled=true`. Additionally, Vercel Services terminates TLS before forwarding internal HTTP traffic to the ASP.NET Core container (`http://0.0.0.0:80`), causing `Antiforgery` with `CookieSecurePolicy.Always` to throw HTTP 500 on `/api/v1/auth/csrf` unless `Request.Scheme` reflects HTTPS after trusted gateway verification.
- **Decision:**
  1. Add `Echoa:HostedAuth:RequireConfirmedEmail` (default `true`). When explicitly set to `false`, hosted registration and cookie sign-in work immediately without SMTP, returning `{ emailConfirmationRequired: false }`, while email-dependent routes (`/confirmEmail`, `/resendConfirmationEmail`, `/forgotPassword`, `/resetPassword`) fail closed with `503` (`email_delivery_not_configured`) whenever SMTP settings are incomplete.
  2. Keep `CookieSecurePolicy.Always` on `echoa.auth` and `Antiforgery` and keep `ReverseProxyConfiguration` strict and unchanged for client IP / untrusted proxy headers. Inside the `X-Echoa-Gateway` middleware, only after the constant-time `FixedTimeEquals` gateway secret check succeeds for a non-health route (which the Next.js BFF only attaches over `https:`), normalize `context.Request.Scheme` to `https`.
- **Consequences:** Learners can register and sign in immediately on `https://echoa-two.vercel.app` with CSRF, `HttpOnly`/`Secure`/`SameSite=Strict` cookies, and Neon-persisted Data Protection keys. Password recovery and email confirmation remain safely disabled with `503` until transactional SMTP credentials are configured and `RequireConfirmedEmail` is restored to `true`.

## 2026-12-12 — Recheck admin role membership against Identity

- **Status:** Implemented as authorization hardening; no admin endpoint or provisioning operation is exposed.
- **Context:** Role claims in an authenticated cookie can outlive a server-side role revocation. Trusting only `RequireRole("Admin")` would leave a stale privileged claim usable until cookie revalidation.
- **Decision:** Keep the authenticated admin role claim requirement and add an authorization handler that resolves the user and checks current membership through `UserManager` for every `EchoaAdmin` authorization decision. Fail closed when the account or membership is absent.
- **Consequences:** Forged/stale claims are denied at the protected policy boundary; this adds an Identity store read to any future admin request. A database-backed regression now checks the same pre-revocation principal before and after revocation, but remains unrun without the isolated PostgreSQL service. Provisioning, audit retention and admin workflows remain gated by `ADMINISTRATION_DESIGN.md`.

## 2026-12-22 — Push the owner's progress to Rastro de Carreira

- **Status:** Implemented; disabled until configured.
- **Context:** The only current user wants Echoa levels and progress visible in Rastro, a single-user application. The earlier proposal described a read-only `GET` with consent and per-client credentials, built for many learners.
- **Decision:** After each completed activity, and on demand from Profile, the API posts a full snapshot (skill estimates, XP, streak, achievements, last 100 activities, up to 200 vocabulary cards) to one configured HTTPS address with a shared secret. Only the account in `Echoa__Rastro__OwnerEmail` is ever sent; every other account receives 404. The JSON is fixed by a test in both repositories.
- **Consequences:** No queue or migration: a failed send never affects the activity and the next one carries the whole state. A completed activity can wait up to 8 seconds when Rastro is down. Levels remain Echoa's provisional 0–10 estimate, not CEFR. The payload has no email, answers or lyrics. The owner's account must exist before its address is configured, because hosted registration currently does not confirm email ownership.

## 2026-12-22 — Allow third-party songs for the owner only

- **Status:** Implemented for the configured owner. This is an exception to the original-content-only rule, which still applies to the catalog.
- **Context:** The owner wants to practise typing with YouTube songs. Embedding a video grants no rights over lyrics, and LRCLIB states no licence for them.
- **Decision:** The page embeds the official YouTube player and the browser reads synced lyrics directly from LRCLIB. Lyrics stay in the page's memory: they are never sent to Echoa's API, stored, logged, sent to AI or to Rastro. Only artist, title, mode, word counts and time are saved. The native player is never covered or altered, and XP rewards typing, not watching.
- **Consequences:** Songs grant XP and streak but no proficiency evidence, because accuracy is measured in the browser. Opening this to other people requires a licensed lyrics source first.
