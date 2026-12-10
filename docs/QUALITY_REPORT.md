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
- API: .NET 10 solution build passed with zero warnings/errors; 17 domain tests passed.
- API smoke check: liveness returned HTTP 200; readiness returned generic HTTP 503 because PostgreSQL is unavailable. Via the local Next.js server, `/`, `/entrar`, `/tutor` and `/vocabulario` returned 200; CSRF returned a token/cookie, login without CSRF returned 400, and unauthenticated Dashboard, vocabulary and tutor API routes returned 401. OpenAPI lists the tutor endpoint.
- Development Identity routes appear in OpenAPI. The CSRF endpoint issued a request token/cookie and a login POST without the token returned HTTP 400 before touching the database. Registration, confirmation delivery and sign-in have not been end-to-end tested without PostgreSQL.
- Authenticated profile/dashboard routes return HTTP 401 without a session; no learner or email data is returned in that case. The web server forwards only approved auth/session routes and authentication/antiforgery cookies. No live database sign-in or authenticated browser session has been tested.
- EF: Identity, demo marker, skills, overall proficiency, daily-plan and vocabulary/review-history migrations generated; model snapshot reports no pending changes and idempotent SQL generation succeeded (16,238 bytes). No live database apply/upgrade has been run.
- Domain: 17 tests passed for skill/proficiency bounds, daily-plan transitions, vocabulary validation and deterministic review intervals. Application: four tutor tests passed for bounded input, fixed local response, language fallback and non-echo of the learner's text.
- Compose: `docker compose config --quiet` passed. Docker daemon and container startup are unavailable/unverified.
- CI workflow added for Node 24 and .NET 10. GitHub Actions run `48659155429` passed both web and API jobs, including the database-free migration script generation.
- `npm ci` reports peer-range warnings because ESLint 10 is current while several ESLint plugins nested under `eslint-config-next@16.5.1` still declare support only through ESLint 9. ESLint typecheck/lint/build all pass; keep this compatibility watch visible.

## Required validation as the application appears

Discover and document actual commands for build, typecheck, lint, tests, API contracts, migrations, E2E, accessibility, dependency/security scanning, and production build. Run relevant checks for each change; do not silently skip a configured gate.
