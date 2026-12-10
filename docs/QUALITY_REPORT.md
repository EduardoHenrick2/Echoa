# Quality report

Audit date: 2026-12-10.

## Baseline

The repository was empty when audited. The baseline had no application sources, dependency manifests, CI workflows, test projects, or validation scripts. Subsequent implementation checks are recorded below; integration against a running database, browser responsive inspection, and production security review remain open.

## Setup checks performed

- Confirmed the remote repository was empty before the initial commit.
- Confirmed the initial README commit and setup branch push succeeded.
- Whitespace (`git diff --check`) was run for the README commit.

Each implementation commit was checked with `git diff --check` before push.

## Current implementation checks

- Web: `npm run typecheck`, `npm run lint`, and `npm run build` passed after the Dashboard, auth, and vocabulary integration.
- Web production dependency audit: `npm audit --omit=dev --audit-level=moderate` reported zero vulnerabilities.
- API: .NET 10 solution build passed with zero warnings/errors; latest suite has 19 domain and 18 application tests passing (includes activity modality and original music catalog scoring).
- API smoke check: liveness returned HTTP 200; readiness returned generic HTTP 503 because PostgreSQL is unavailable. Via the local Next.js server, `/`, `/entrar`, `/tutor`, `/vocabulario`, `/licoes` and `/licoes/grammar-simple-past-01` returned 200; CSRF returned a token/cookie, login without CSRF returned 400, and unauthenticated Dashboard/vocabulary/tutor/activity API routes returned 401; the removed direct-completion route returns 404. OpenAPI lists tutor and activity-attempt endpoints.
- Development Identity routes appear in OpenAPI. The CSRF endpoint issued a request token/cookie and a login POST without the token returned HTTP 400 before touching the database. Registration, confirmation delivery and sign-in have not been end-to-end tested without PostgreSQL.
- Authenticated profile/dashboard routes return HTTP 401 without a session; no learner or email data is returned in that case. The web server forwards only approved auth/session routes and authentication/antiforgery cookies. No live database sign-in or authenticated browser session has been tested.
- Profile update smoke: unauthenticated `PATCH /api/v1/me` is included in OpenAPI and requires a session (HTTP 401). The request model limits changes to display name and UI language; authenticated persistence awaits PostgreSQL.
- Listening activity slice: original catalog content and scoring tests pass; unauthenticated catalog/detail calls return 401 and health liveness returns 200. The detail endpoint requires an authenticated database-backed learner, which remains unavailable locally.
- Music demo: web typecheck, lint, production build and route generation pass, including `/musicas` and `/musicas/[trackCode]`. Local HTTP smoke returned 200 for both pages, 401 for unauthenticated catalog/detail APIs, and OpenAPI includes both endpoints. Playback itself requires a browser with speech synthesis and Web Audio; no learner session or PostgreSQL could be tested here.
- EF: Identity, demo marker, skills, overall proficiency, daily-plan, vocabulary/review-history, activity-attempt and evidence migrations generated; model snapshot reports no pending changes and idempotent SQL generation succeeded (22,857 bytes). No live database apply/upgrade has been run.
- Domain: 19 tests passed for skill/proficiency bounds, daily-plan transitions, activity attempt/evidence invariants, vocabulary validation and deterministic review intervals. Application: nine tests passed for activity scoring and the local tutor's bounded input, fixed response, language fallback and non-echo behavior.
- Compose: `docker compose config --quiet` passed. Docker daemon and container startup are unavailable/unverified.
- CI for Node 24 and .NET 10: activity-attempt implementation passed both jobs in GitHub Actions run `48673374824`, including tests and migration SQL generation. CI runs on every branch push.
- `npm ci` reports peer-range warnings because ESLint 10 is current while several ESLint plugins nested under `eslint-config-next@16.5.1` still declare support only through ESLint 9. ESLint typecheck/lint/build all pass; keep this compatibility watch visible.

## Required validation as the application appears

Discover and document actual commands for build, typecheck, lint, tests, API contracts, migrations, E2E, accessibility, dependency/security scanning, and production build. Run relevant checks for each change; do not silently skip a configured gate.
