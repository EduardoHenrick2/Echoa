# Echoa execution status

Last verified: 2026-12-12 (America/Sao_Paulo).

## Re-entry audit and validation

- Re-audited the authorized `codex/echoa-tutor-progress` worktree before editing; it started clean at `58a8f3a`. `git fetch origin` found no remote-only commits. The active branch was 77 commits ahead of its cached origin work-branch ref. The Agenda, browser-coverage and proxy-hardening worktrees were clean and their heads were ancestors of the active branch.
- The original checkout remains at `07f2acc` with its mixed staged/unstaged Tutor and Agenda work intact. The named Tutor stash remains present. Neither was modified. The local remote-tracking ref may not reflect the current GitHub server until a later authorized sync; no push, merge or deploy occurred.
- Current host check: `ECHOA_TEST_CONNECTION_STRING` is unset and `docker info` exits 1 because Docker Engine is unavailable. No database was contacted. PostgreSQL tests that call `EnsureDeleted` remain blocked until the connection is positively verified as the disposable `echoa_integration_test` database.
- Passed in this cycle: .NET Release solution build (0 warnings/errors), Domain 44/44, Application 96/96, API database-free policy/CSRF/cache/rate-limit/proxy suite 27/27; web lint, typecheck, unit tests 11/11 and production build. Production Playwright finished 56 passed, 5 skipped. An initial full run exposed one flaky Vocabulary E2E locator (loading and success messages both have `role=status`); the locator now targets the success text, the focused spec passed 12/12 over three repeats, and the full suite then passed without a retry or failure. Skips remain unverified flows, chiefly authenticated/database-dependent and the opt-in synthetic Agenda fixture.
- The independent backend review found no safe high-impact persistence change that can substitute for the unavailable real database run. Next highest-value action: run the already-authored ownership, Tutor evidence, admin grant/revoke, Agenda and Speaking integration cases on the isolated database runner. Do not weaken them or report mocks as persistence proof.
- Independent localization follow-up found the Evolution section title “Competências” missing from the en-US dictionary. Added the mapping to “Skills” and asserted it in the synthetic en-US route sweep; passed lint, typecheck, web unit tests 11/11, production build and the focused persisted-language E2E (1/1). Learning content and user-authored text remain unchanged.

## Git and preserved work

- The original checkout at `C:\Users\eduar\Documents\Codex\2026-12-10\tud\work\Echoa` remains on `codex/echoa-autonomous-development` at `07f2acc`, 39 commits ahead of its configured origin at the latest inspection. Its staged/unstaged work is preserved in place.
- Active implementation is isolated in `C:\Users\eduar\.codex\worktrees\echoa-tutor-progress\Echoa` on `codex/echoa-tutor-progress`. The continuation commits are local only; no push, merge or deploy was made. Keep each independent task in an explicit-path commit.
- The original Dashboard, shared pixel system, Lessons, Vocabulary and their QA records were isolated in explicit-path commits on the prior development branch. No unmerged paths were present in the active isolated worktree.
- Safety stash `wip tutor progress opt-in before remote sync` remains present and untouched.
- Tutor WIP remains staged/unstaged across its source, tests and documentation; `src/Echoa.Application/Tutor/TutorLearnerContext.cs` is untracked. `apps/web/e2e/tutor.spec.ts` still combines Tutor coverage with the independent 503 retry regression and remains outside the visual commits.
- Changes identified are the Tutor progress opt-in/personalization implementation, its API and application tests, and related AI/API/status/backlog documentation. `apps/web/e2e/tutor.spec.ts` also contains the independent Metas/Evolução 503 regression correction described below. The syntax correction and `HasPersonalizableSignal` adjustment in the application test/API files are part of the Tutor work.
- The pixel UI primitives and Lessons catalog were isolated into separate explicit-path commits after validation. The mixed Tutor E2E file and Tutor source/test work remain untouched by those commits. No push was made.

## E2E failure investigation

The previous Metas and Evolução tests returned 503 for the first intercepted request and 200 for every later request. The Playwright web server runs Next.js in development, where React Strict Mode may repeat an effect during mount. A repeated initial request therefore got the mock 200 before the user selected retry, and the page correctly moved to success. This was a test-mock assumption, not an application cache/fallback defect.

Both mocks now return 503 until the explicit retry action, then return 200. The tests assert the error state while the initial request(s) fail and verify a new request and successful recovery after retry. Both tests pass against development and production servers. No application screen code was changed for this issue.

## Validation on this workstation

- Node.js `26.13.1`, npm `11.20.0`; repository target is Node 24. `npm ci` installed 355 packages; npm reported 0 vulnerabilities and peer-range warnings for ESLint 10 versus Next plugins declaring support through ESLint 9.
- .NET SDK `10.0.405` is available at the repository work tools path; the global `dotnet` resolves to 11.0.100 and does not satisfy `global.json`.
- Playwright Chromium was installed in the user Playwright cache. Docker is installed but its daemon is stopped; `psql` is not installed. No database was inspected or used.
- Passed: `npm run typecheck`, `npm run lint`, `npm test` (7/7), `npm run build`, API Release build (0 warnings/errors), and Application Release tests (73/73).
- Passed: affected Metas/Evolução E2E cases in development (2/2) and production (2/2); full non-authenticated production E2E suite (15 passed, 1 authenticated case skipped because the isolated PostgreSQL test setup was unavailable).
- PostgreSQL integration tests remain unrun until an explicitly identified disposable `echoa_integration_test` database is available and validated.

## Visual inventory and references

- Routes: Dashboard `/`; Agenda `/agenda`; Achievements `/conquistas`; sign-in `/entrar`; Progress `/evolucao`; lesson catalog/session `/licoes` and `/licoes/[activityCode]`; Goals `/metas`; Music catalog/detail `/musicas` and `/musicas/[trackCode]`; Profile `/perfil`; Tutor `/tutor`; Vocabulary `/vocabulario`.
- Shared views include `dashboard-view`, `activity-catalog-view`, `activity-session-view`, `auth-form`, `echoa-brand`, `goals-view`, `progress-view`, `music-catalog-view`, `music-track-view`, `profile-view`, `tutor-view`, `vocabulary-view`, `achievements-view`, and `speaking-practice-view` under `apps/web/src/components/`.
- The Dashboard combines navigation, journey artwork, daily plan, insight and progress/skill panels. Music has its own catalog, track detail, playback and vocabulary components. Tutor, Goals and Progress use dedicated views.
- `globals.css` defines a dark navy/cyan/violet palette and shared shell styles. The audited palette is now documented with 4px pixel step, 4px panel corners, 2px control corners, and a hard 3px frame shadow. Dashboard journey, Music vocabulary and Speaking also have CSS modules. Body typography remains Arial/Helvetica; pixel lettering is not added because no display font is bundled.
- The current Dashboard visual pass scopes flat frames, crisp control edges and the small block treatment to `.app-shell`; Music and other module styles are not globally replaced. The journey illustration and E/wave SVG are retained. Authenticated Dashboard journeys now place only the real fluency estimate on the route. The four sample steps remain only in the clearly labeled development preview.
- The supplied references are now stored at `docs/design-references/echoa-dashboard-primary-reference.png` and `docs/design-references/echoa-retro-supplementary-wireframe.png`. They are documentation references, not application artwork. The second wireframe's cassette/player, portrait and music widgets remain excluded from Dashboard.
- Dashboard was visually reviewed at 1440×900, 390×844 and 334×796. A local isolated mock response verified the 5.1 meter value, omitted preview/CEFR labels for authenticated data, kept the marker inside the journey panel, and produced no horizontal overflow. The mock did not contact a database.
- The first Dashboard visual slice passed the configured web typecheck, lint, unit tests, production build and production E2E suite. Focus styling inherits the shared 3px white outline with cyan halo; visual review at desktop and narrow widths found no horizontal overflow. Real learner loading/error behavior remains covered by the existing app flow and was not redesigned in this slice.
- Stage 2 consolidates global color/type/spacing/radius/elevation/motion tokens and adds shared Pixel UI primitives. The Lessons catalog now adopts those primitives and derives skill categories/counts from API data; per-activity progress is not returned by the current catalog API, so the UI links to evidence-backed Evolution instead of inventing item states.
- Stage 2 plus subsequent Lessons, Vocabulary and Music catalog slices passed web typecheck, lint, seven Node tests, production build, and full production E2E (22 passed; one authenticated/database-dependent test skipped). Dedicated E2E covers six viewports on all three catalogs, no horizontal overflow, skill filters, keyboard retry/grade actions, empty/401 states, add-card and reduced motion. Contrast ratios for the shared palette are 16.34:1 (primary text), 8.22:1 (muted text), 11.07:1 (cyan on surface), and 11.56:1 (button text on cyan). No database was contacted.
- Music track detail now uses the shared pixel panels, section headers, controls, badges, and loading/error states. The local player, original lyrics, Listening attempt, vocabulary save, rights metadata, API contracts and database remain unchanged. Typecheck, lint, seven Node tests, production build and full production E2E passed; E2E: 23 passed, one authenticated/database-dependent test skipped. The new detail test checks rights disclosure and no horizontal overflow at 334, 390, 640, 768, 1024 and 1440px. No database was contacted. Next screen: Tutor.
- Tutor's existing conversation is now framed with shared Pixel UI, the shared Echoa mascot, and responsive square conversation panels. The UI explicitly says the Tutor is a local demo without an LLM. Existing deterministic scenarios, corrections, 1,000-character bound, retry behavior and optional progress consent remain unchanged. New synthetic E2E covers long input/output, six viewport widths, a recoverable 503, empty input, visible keyboard focus and reduced motion; desktop/mobile screenshots were reviewed. Typecheck, lint, seven Node tests, production build and full production E2E passed (25 passed, one authenticated/database-dependent test skipped). No database was contacted.
- Evolution now separates eight-week scored-evidence activity from the latest per-skill estimates, distinguishes unavailable estimates from numeric zero, and explains the provisional 0–10 heuristic, minimum evidence threshold and 500-record cap. It shows no fabricated overall score, proficiency trend, CEFR label or unsupported activity links. No API/database changes were made. Typecheck, lint, seven Node tests and production build passed; full production E2E passed 27 tests with one authenticated/database-dependent flow skipped. New E2E checks six viewport sizes and no horizontal overflow, numeric zero versus unavailable, capped history, and the existing progress loading/auth/retry semantics. `IMPLEMENTATION_BACKLOG.md` remains excluded pending a clean integration pass because staged and unstaged Tutor work is still present there. No database was contacted.
- Goals now uses the shared pixel UI for its existing CSRF-protected target form and UTC progress summary. The 401 state links to sign-in; recoverable load errors retain a keyboard-operable retry. Dedicated synthetic E2E covers all six viewports, no overflow, save payload/CSRF, 401/503 handling and unset targets. Typecheck, lint, seven unit tests, production build and full production E2E passed (32 passed; one authenticated/database-dependent flow skipped). Desktop and 334px mobile captures were visually reviewed. No API/database changes or database access.
- Achievements now uses the shared pixel system and shows only API-backed awards, dates and status. It does not equate XP with proficiency; 401 routes to sign-in and temporary failures can be retried. Six viewport sizes and empty/error branches are covered. Typecheck, lint, build, and both development and production focused E2E passed (3/3 each). Visual review used synthetic data at 1440×900 and 334×796. No API/database change or database access. Agenda has a separate in-progress working-tree change that remains uncommitted and preserved; continue with its audit before integration.
- Profile now uses the shared pixel system while preserving its existing profile PATCH, CSRF, data export, logout and password-confirmed account deletion flows. The learning language remains read-only. Six viewport sizes, no overflow, save payload/token, export filename, deletion confirmation/redirect, and 401/503 retry are covered. Typecheck, lint, build and focused E2E passed in development and production (5/5 each). Desktop/mobile screenshots were visually reviewed and removed; all data mutations and download responses were intercepted. No API/database change or database access. The uncommitted Agenda WIP remains preserved for separate review.
- Authentication `/entrar` now uses the shared Echoa pixel frame while retaining sign-in, registration, forgot/reset password, set-password, CSRF and existing endpoint payloads. Synthetic E2E covers six viewport widths, registration and recovery payloads, generic login failure, and the Development local-mail notice. Typecheck, lint and production build passed; production-focused E2E passed 4/4. Registration/recovery remain subject to the existing Development-only backend mapping; this visual work does not enable production email/auth flows. No database accessed. Tutor and Agenda WIPs remain untouched.
- Lesson activity sessions now use the shared pixel system for listening prompts, browser speech controls, response/feedback and completion. Existing CSRF, idempotency and attempt endpoints are unchanged. A synthetic production E2E covers six widths, no horizontal overflow and the start/answer/complete flow with a stubbed API and intercepted same-origin requests; it passed 1/1. Typecheck, lint and production build passed; no database accessed.
- Added axe-based WCAG 2.1 A/AA Playwright scans for ten representative routes, six authentication form states, and four lesson-session states. The scans found and fixed mobile navigation accessible-name mismatches, an unmarked inline lesson link, and audio-player label/content mismatches. Production smoke passed; authenticated session scanning passed against isolated local synthetic data. No database accessed.

## Accessibility recovery states (2026-12-11)

- Added seven axe WCAG 2.1 A/AA scans at 334px for unauthorized, empty, recoverable error and post-retry states across Evolution, Achievements, Vocabulary, Goals and Music. Responses are synthetic and intercepted; no database or account is used.
- Fixed the existing Dashboard accessibility smoke's streamed-render race by waiting for the level-one heading before choosing which real Dashboard state to scan.
- Passed together in local Chromium development: both axe specs (2/2), web lint and typecheck. Other browser engines and manual assistive-technology review remain unverified.

## NuGet dependency audit gate (2026-12-11)

- API CI's solution restore now audits direct and transitive dependencies and blocks moderate/high/critical vulnerabilities; missing or unsupported vulnerability audit data also fails the restore.
- The first local attempt exposed MSBuild's semicolon parsing; the workflow now percent-escapes its warning-code list. Installed the pinned .NET SDK `10.0.405` under `work/`, redirected NuGet and CLI caches to `work/`, and passed the exact solution restore/audit command across all projects. No moderate-or-higher vulnerability or audit-source error was reported. No database or post-change remote CI runner was used.

## Explicit reverse-proxy trust (2026-12-11)

- Implemented an opt-in allowlist of exact proxy IPs. Forwarded-for/proto processing is disabled by default, validates configuration at startup, accepts one symmetric hop only from configured proxies, and runs before HTTPS redirection/authentication/rate limiting. IPv4-mapped IPv6 peers are supported in both configuration directions; forwarded-host remains disabled.
- Passed: focused TestServer coverage (20/20) on SDK `10.0.405`, including a full API startup validation case, with no database connection string supplied; API solution restore and the NuGet audit gate passed. The selected upstream must sanitize forwarded headers; the hosting path and distributed rate limiting remain unresolved production gates.

## Agenda signed-out accessibility regression (2026-12-11)

- Added a separate Axe WCAG 2.1 A/AA scan for Agenda's signed-out state at 334px and 1440px. It confirms the page heading, sign-in message and link before scanning; it uses no account, API fixture or database and does not modify the separate Agenda WIP files.
- Passed: focused Playwright spec in development and production (1/1 each), web lint, typecheck, Node tests (7/7), and production build. The scanned source is the clean committed Agenda implementation in this worktree; rerun against the preserved Agenda WIP after its integration before treating that visual version as verified.

## Firefox and WebKit smoke coverage (2026-12-11)

- Playwright now keeps the full existing suite on Chromium and runs focused signed-out `/entrar` and `/agenda` smoke checks in Firefox and WebKit at all six supported widths (334, 390, 640, 768, 1024 and 1440px), including Axe WCAG 2.1 A/AA and horizontal-overflow checks. CI installs all three Playwright browser engines.
- The full production E2E command passed 48 tests with 2 authenticated/database-dependent tests skipped; this includes the Firefox and WebKit smoke (1/1 each). Before the run, two existing Chromium assertions were aligned to the current accessible labels in Music and Tutor. Chromium still runs the broader suite; Firefox/WebKit do not yet run every flow. No post-change hosted CI run was performed.
- After broadening the smoke to both entry routes and all six widths, focused Firefox/WebKit E2E also passed in development and production mode (2/2 per run).

## Tutor progress opt-in and independent miss evidence (2026-12-11)

- Ported the Tutor opt-in WIP to an isolated branch. Progress personalization stays off by default; the control remains available during an active scenario and progress lookup, applies per reply, and is cleared when resetting the scenario. An in-flight progress GET is aborted when consent is revoked or reset. The API limits the summary to the authenticated learner and deduplicates recent wrong answers by activity code/version before selecting the 24 newest independent signals.
- Added API integration assertions for repeated attempts of one version versus a distinct version, expired evidence, another language and the `personalized` flag. API integration source compiles, but the PostgreSQL-backed regression has not run locally: the isolated `echoa_integration_test` service is unavailable. No database was contacted.
- Passed: .NET Release solution build (0 warnings/errors), Domain tests (39/39), Application tests (73/73), web lint/typecheck/unit tests (7/7), production build, and Tutor consent E2E (3/3) in both development and production modes.

## Agenda pixel refresh (2026-12-11)

- Ported the preserved Agenda page/CSS/test WIP into the isolated branch. Shared pixel panels, heading, badges and loading/error primitives are used; the weekly plan API path and today's activity links are retained.
- The new signed-out responsive E2E passes in development and production at 334, 390, 640, 768, 1024 and 1440px (1/1 each). Axe WCAG 2.1 A/AA passes at 334px and 1440px against this refreshed source in development and production (1/1 each). Lint, typecheck, 7 Node tests and production build passed.
- Desktop 1440×900 and mobile 334×796 signed-out screenshots were visually inspected; hierarchy, wrapping and the sign-in action fit both layouts. Authenticated week data/actions remain to be checked. No API or database was contacted.

## Speaking audio and microphone checks (2026-12-12)

- Added an authenticated browser check using Chromium's fake audio device and test-only mic permission. It verifies that reference speech uses the expected English phrase/rate without requesting the microphone, recording is opt-in and temporary in a Blob URL, tracks stop, the URL is revoked on completion, the completion call has no audio body, and the UI labels the practice as unscored. The API integration suite separately asserts `PracticeOnly` and `score: null`.
- Lint, typecheck and production build passed. The Chromium E2E passed 1/1 in development and 1/1 against the production Next.js server with `ECHOA_TEST_SYNTHETIC=1`, an isolated HTTP fixture and fake microphone; it confirmed reference invocation, opt-in capture, Blob cleanup, no audio POST payload and unscored UI. It did not contact the real API/database or physical microphone. The live authenticated CI run still needs to verify the real API contract.

## Agenda cross-browser validation (2026-12-12)

- Re-ran the committed Agenda pixel refresh together with signed-out `/entrar` in Firefox and WebKit at 334, 390, 640, 768, 1024 and 1440px. Both engines passed the Axe WCAG 2.1 A/AA scans and horizontal-overflow assertions in development and production mode (2/2 per run).
- The six-width, two-route Axe sequence exceeded Playwright's default 30-second test budget in Firefox during the first development run. Increased only this test's timeout to 90 seconds; the repeated development and production runs then passed. No application runtime code changed.

## API response cache policy (2026-12-12)

- Added a central response policy for `/api/v1`: all API responses use `Cache-Control: private, no-store`, including health responses, authentication failures and responses that already set a cache directive.
- Passed the focused API TestServer regression (3/3): public liveness, unauthenticated `/me`, and a Development CORS preflight for an allowed web origin return the expected status and both cache directives. The cache policy runs before CORS so its short-circuit response is covered. The tests used an inert connection string; no database connection was opened. The full PostgreSQL integration suite remains unrun because the isolated service is unavailable.

## Tutor accessibility states (2026-12-12)

- Added Axe WCAG 2.1 A/AA and horizontal-overflow checks for Tutor's initial screen and opt-in progress-summary state at 334px and 1440px, using clearly synthetic recent evidence.
- Passed focused Playwright in development and production (1/1 each), plus web lint and typecheck. No account, API service or database was used.
- Firefox and WebKit also passed the same Tutor states at 334px and 1440px. The combined Tutor plus `/entrar`/`/agenda` cross-browser file passed 4/4 tests in both development and production.

## Agenda authenticated-plan presentation (2026-12-12)

- Added an opt-in local HTTP fixture, enabled only by `ECHOA_TEST_AGENDA_FIXTURE=1` and isolated on port 5069, plus a focused test command for signed-in weekly-plan rendering. The fixture checks the synthetic session cookie and returns a generated UTC week with available, in-progress, completed, pending and empty-day states.
- Passed in development and production (1/1 each): the SSR request forwards the cookie; only today's available/in-progress activities link to their expected lesson routes; statuses/counts, UTC today, empty days, Axe WCAG 2.1 A/AA and no-overflow checks pass at 334px and 1440px. This verifies UI and request wiring only; it does not verify real auth, ownership or persistence. No real API/database was contacted.
- Extended the existing authenticated CI browser flow to compare the real Dashboard plan with `/agenda`, verify the UTC date, item count/status-driven links and mobile/desktop overflow. This test was linted/typechecked but not executed locally because the isolated PostgreSQL API fixture is unavailable; its real-auth result is pending the dedicated CI job.

## Full web production E2E regression (2026-12-12)

- The first full suite run exposed stale Tutor assertions for the old privacy sentence and consent label. Updated the existing tests to the current visible UI wording without removing assertions or changing app behavior.
- Passed `CI=true npm run test:e2e`: 55 passed, 4 skipped, 0 failed, including Chromium flows and Firefox/WebKit smoke coverage. The skips were authenticated/database-dependent cases and the opt-in synthetic Agenda fixture. `npm run lint` and `npm run typecheck` also passed.

## Next.js API proxy cache policy (2026-12-12)

- The same `private, no-store` rule now covers every response generated by the Next.js `/api/echoa` proxy, including blocked routes, missing API configuration and upstream failure; proxied responses override weaker upstream cache directives.
- Passed `npm test` (9/9), web lint and typecheck. Tests use a mocked fetch and synthetic request data; no API service, account or database was used.
- `npm run build` passed. The complete production E2E suite passed with 55 tests and 4 expected skips (authenticated/database-dependent cases and the opt-in synthetic Agenda fixture); no failures.

## API CSRF middleware regression (2026-12-12)

- Added focused Development TestServer coverage proving identity mutations without an antiforgery request token return `400 invalid_csrf_token`, while a token issued by `/api/v1/auth/csrf` passes validation and reaches routing.
- Passed the focused .NET test filter (2/2). The fixture uses an inert connection string and both requests stop before any database-dependent endpoint; no database was contacted.
- Also passed the Domain Release suite (44/44) and Application Release suite (83/83) using the pinned .NET 10 SDK; these suites do not require PostgreSQL.

## Tutor safety phrase regression coverage (2026-12-12)

- Broadened the synthetic local Tutor's tested phrase variants for prompt extraction, explicit credential disclosure, harmful instructions and account intrusion. Generic and active-scenario cases assert no full input echo and no appended personal progress context. An independent read-only review found the phrases appropriately specific and the assertions aligned with the code's bounded behavior.
- Passed the full Application Release suite (94/94). This strengthens categorization and regressions only; it does not establish semantic moderation, and no external model or database was used.

## Persisted interface language (2026-12-12)

- Added PT-BR/en-US interface dictionaries and a client language context across Dashboard, lessons, music, Tutor, vocabulary, progress, goals, achievements, Agenda, authentication and profile. The authenticated profile's existing `preferredUiLanguage` field drives the language; profile save updates the current UI immediately and the choice survives a reload. The provider updates `<html lang>` after hydration and defaults to PT-BR when the profile cannot be resolved.
- Dynamic learning payloads such as lesson/activity prompts, tutor replies, track metadata/lyrics and learner-created vocabulary remain in their source/content language; this slice translates interface copy and status labels, not that content.
- Passed web lint, typecheck, unit suite (11/11), production build, Profile and Evolution E2E cases, plus a synthetic API E2E that changed en-US to pt-BR and reloaded. The synthetic test checked Axe WCAG 2.1 A/AA and no horizontal overflow at 334px and 1440px. It uses a local fixture and no account/database.
- Passed full production Playwright suite after correcting Profile and Evolution assertions for the active locale: 55 passed, 5 expected skips, 0 failures. The opt-in locale test was separately run against the synthetic API fixture and passed; database/authenticated cases remain skipped. PostgreSQL and real authenticated database flows were not used.
- Expanded the opt-in locale E2E to exercise en-US headings and empty states on Lessons, Agenda, Music, Vocabulary, Goals, Evolution, Achievements and Tutor at 334px, in addition to Dashboard/Profile and the saved-language reload path. It checks `html lang` and horizontal overflow on each route; the expanded scenario passed. Axe remains checked on Dashboard mobile and desktop in this scenario.

## Identity rate-limit partition key (2026-12-12)

- The Identity policy now partitions by remote IP plus the resolved endpoint display name, rather than the raw path. Case-insensitive route variants therefore share one fixed-window bucket; request-path normalization remains only a fallback if endpoint metadata is unavailable.
- Added a TestServer regression that exhausts the existing 30-request minute window and confirms an uppercase path variant receives HTTP 429. The focused TestServer set covering this policy, trusted-proxy ordering and CSRF passed (23/23). API Release build passed with zero warnings/errors. No database was used.
- Rate-limit partitions remain in process memory. This fixes a per-process path-variant bypass; it does not provide cross-replica limits or resolve the production proxy/topology gate.

## Admin role revocation freshness (2026-12-12)

- The `EchoaAdmin` policy now checks both the authenticated Admin role claim and current Identity role membership through `UserManager` on each policy evaluation. Stale/forged claims and deleted users fail closed. No admin endpoint or provisioning operation was added.
- In-memory policy tests now cover anonymous, learner, valid admin, forged/stale admin claim and missing-admin-claim cases. The API Release build passes with zero warnings/errors. The existing PostgreSQL integration test was extended to authorize a principal before and after role revocation, but cannot be run without the isolated database; no database was used in this slice.
- Current gates remain: approved out-of-band provisioning/revocation, actual endpoint 401/403/authorized coverage, transactional append-only audit records before any state-changing admin route, and the isolated PostgreSQL run. The verifier adds one Identity store membership read when an admin policy is evaluated.

## Vocabulary stale queue recovery (2026-12-12)

- The review queue now hides prior cards while a refresh is in flight and clears them if that request fails. A stale card list cannot remain actionable or appear current while the server state is being revalidated.
- Added a Playwright regression that loads one synthetic card, confirms it is hidden and refresh is disabled during a delayed request, then returns HTTP 503 and verifies the error state.
- Passed `npm run test:e2e -- e2e/vocabulary-view.spec.ts` (4/4), `npm run lint`, `npm run typecheck`, `npm test` (11/11), and `npm run build`. The API was stubbed only for the focused UI scenario; no account or database was used.

## Original Listening catalog expansion (2026-12-12)

- Added `listening-library-01`, an original listening announcement with deterministic accepted/rejected room answers. It is published in the lesson catalog and daily-plan selector, and its title, prompt, feedback and plan detail have UI-language dictionary entries; the learning content itself remains authored in English.
- Added application regressions for answer evaluation and unseen-activity rotation. The first test run correctly revealed that its old rotation history did not include the new unseen lesson; the fixture was updated to represent a completed lesson when testing repeat selection, with a separate assertion for selecting the new lesson.
- Passed Application Release tests (96/96), API Release build (0 warnings/errors), web lint, typecheck and production build. No API integration test or database was run. Speaking assessments, voice/accent variety, real ASR and overall proficiency history remain separate work.
