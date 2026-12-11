# Project status

Last audited: 2026-12-10 (America/Sao_Paulo).

## Baseline audit

- GitHub remote: `https://github.com/EduardoHenrick2/Echoa.git`, public, connected account reports push permission.
- Remote was empty at audit. Work branch: `codex/echoa-autonomous-development`, created from unborn `main` without modifying it.
- Initial README commit `4458a82` has been pushed to the work branch. Git author configured as `Eduardo Lopes <eduardohenrick900@gmail.com>`.
- No application sources, manifests, DB schema, CI, API or tests existed at baseline. No pre-existing user modifications were found.
- The master build prompt defines the product and stack; see `ARCHITECTURE.md` and `DECISIONS.md`.

## Host tooling observed

- Node.js `v26.13.1`; npm `11.20.0`. Repository CI/runtime target is Node 24 LTS (`.nvmrc`).
- .NET 10.0.405 SDK installed locally under the ignored task `work/.tools/dotnet10`; repository pins it through `global.json`. The global host also has SDK `11.0.100` and runtimes 10.0.15 / 11.0.0.
- Docker CLI is installed. Docker daemon probe did not return within the initial timeout; verify daemon availability separately before using containers.
- Python, `psql`, `uv`, and GitHub CLI were not found in PATH during the initial probe. No local PostgreSQL CLI is required if the Docker engine is usable.
- These are host observations, not repository pins. See `TOOLS_AND_PROVIDERS.md` for official version research.

## Approved references and visual requirements

- Image 1 is the approved high-fidelity visual direction: midnight navy surfaces, cyan accents, pixel-art journey landscape, pixel lettering used selectively, strong white/cyan hierarchy, outlined panels, game-inspired but polished.
- Image 2 is a lower-fidelity structural reference. Its embedded album art/music player conflicts with the explicit master-prompt instruction to keep music and artist imagery out of Dashboard. Follow the explicit instruction; retain the navigation, journey/progress, daily plan, insight and skills layout, and move music playback into Music.
- The logo is the E-with-sound-waves Echoa mark shown in image 1 header; preserve its symbol and wordmark identity. The sprite mascot in a coach insight is a supporting character, not a replacement logo.

## Current implementation status

Phase 1 architecture and setup docs are committed. Phase 2 web/API scaffolds, Compose config and CI are committed; the .NET solution contains Domain, Application, Infrastructure, API and test projects. EF Core migrations cover Identity, a marked demo learner, six skill estimates, a separate overall proficiency estimate, daily-plan items, and vocabulary cards/review history. Development-only Identity supports registration with display name, email confirmation, resend, cookie login/logout and code-based password recovery; the sink writes locally and decodes links for copy/paste. A PostgreSQL-backed test walks the full lifecycle using synthetic accounts. The authenticated Dashboard API reads only the caller's records, and daily-plan state changes enforce ownership. The Next.js Dashboard fetches per-user data server-side when an auth cookie exists, and an allowlisted same-origin proxy supports the development Identity flow. `/perfil` and protected `PATCH /api/v1/me` update only the authenticated learner's display name and UI language; the learning language cannot be edited while English is the only catalog. The `/vocabulario` UI creates learner-owned cards, reveals meanings and submits recall grades; the API schedules deterministic intervals, exposes a bounded due queue and records idempotent results. The `/tutor` page uses an authenticated local synthetic provider with one-message context, strict length limits and no storage or external calls. `/licoes` serves original Grammar/Reading/Vocabulary, one browser-spoken Listening dialogue and one controlled Writing composition. `/musicas` serves an authenticated original Echoa demo track with locally synthesized backing, browser/device spoken lyrics, line highlighting, cloze exercise, contextual vocabulary and component rights metadata. Fixed learning text is authored content; learner audio is not recorded or uploaded, and text answers are discarded after deterministic assessment. Attempts are idempotent and append evidence when completed. Linked daily-plan items complete with the attempt. The demo preview appears only in Development and is visibly labeled. `GET /api/v1/health/live` returns `{"status":"ok"}` locally; readiness returns 200 with PostgreSQL available. PostgreSQL 18.7 is running locally on 127.0.0.1:5433 because the default port 5432 was already occupied; six migrations applied to its new Echoa database. Authenticated API and same-origin Next proxy checks passed for login/cookies, the five-item Dashboard, profile update-and-restore, the Music catalog, a completed music activity with persisted evidence, and a persisted vocabulary card/review. A new API integration test exercises two-learner profile/vocabulary ownership, foreign review/attempt denial, idempotent replay and single-evidence persistence against the isolated `echoa_integration_test` database; it passes locally and is wired to a PostgreSQL 18.7 service in CI. Next route HTTP checks returned 200. Raw HTTP does not execute browser hydration or visually validate responsive/audio playback. The provisional adaptive-v1 skill updater requires three distinct activity versions for one skill, weights recency and difficulty, stores independent evidence count and confidence, caps updates at 0.5 points and leaves overall proficiency unchanged. The deterministic heuristic has synthetic-history unit tests and a PostgreSQL-backed threshold test, but is not a calibrated language assessment. The owner-scoped `/api/v1/progress` and `/evolucao` view show eight-week activity counts and recent correctness without storing answers; the login and registration screens have now been visually inspected at desktop size with visible keyboard focus and no apparent overflow, but authenticated Dashboard rendering, smaller breakpoints and audio playback remain uninspected. The suite passes locally (19 domain, 24 application and one API integration test); EF reports no pending model changes. CI run 48684991842 for commit a0f27c2 passed Web and API jobs, including PostgreSQL integration tests and migration-script generation. Speaking remains gated on an approach that does not send private audio to a provider. All implementation commits are pushed only to `codex/echoa-autonomous-development`; `main` remains unchanged.

## Gates and limitations

- Dashboard visual implementation may proceed using the supplied references, subject to the no-music-on-dashboard rule.
- Production song catalog, synchronized lyrics, translations, derivative exercises, AI use of protected text and live YouTube Data API depend on rights, policy compliance and credentials/quotas.
- Hosted AI/speech/email, learner audio retention, international data transfers and minors policy require privacy/legal decisions before data is transmitted.
- No deploy, production resource, paid service or merge into `main` has been performed or authorized.
