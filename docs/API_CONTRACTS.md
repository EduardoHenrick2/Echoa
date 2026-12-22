# API contracts

## Conventions

- Base path: `/api/v1`. JSON, UTF-8, UTC RFC 3339 instants, opaque UUID identifiers.
- Success and error shapes are stable and documented; validation errors use `application/problem+json` with field-level details that contain no secrets.
- Authenticated routes derive learner identity from the authenticated principal, never a caller-supplied user ID. Check ownership on every learner-owned resource.
- Every `/api/v1` response, including authentication failures and operational health responses, uses `Cache-Control: private, no-store`; clients and intermediaries must not store API responses.
- List routes use bounded pagination and stable ordering. Use request IDs and idempotency keys for result submission.
- OpenAPI is generated from the API and checked into or published from CI once the API scaffold exists.

## Initial vertical slice

| Method and route | Purpose | Access |
|---|---|---|
| `GET /api/v1/health/live` | Process liveness only. | Public, no sensitive dependency details. Implemented. |
| `GET /api/v1/health/ready` | Readiness including PostgreSQL connectivity. | Internal/operational surface; do not disclose connection data. Implemented; returns generic 503 while DB is unavailable. |
| `GET /api/v1/me` | Current account/profile summary. | Authenticated learner; implemented. |
| `POST /api/v1/auth/register` | Create an English-learning account with display name and UI language; send a confirmation link. | Development-only Identity surface; duplicate email receives a generic success response; local email sink only. |
| `GET /api/v1/auth/confirmEmail` | Confirm an account using the single-use Identity user/code query parameters. | Development-only; valid confirmation is required before login. |
| `POST /api/v1/auth/resendConfirmationEmail` | Resend confirmation instructions. | Development-only; generic response avoids revealing unknown addresses. |
| `POST /api/v1/auth/login?useCookies=true` | Start a same-origin cookie session. | Development-only Identity surface; valid antiforgery token required. |
| `POST /api/v1/auth/logout` | End the current cookie session. | Development-only, authenticated and antiforgery-protected. |
| `POST /api/v1/auth/forgotPassword` | Request a reset code without confirming whether the address exists. | Development-only; confirmed accounts only; local email sink only. |
| `POST /api/v1/auth/resetPassword` | Replace the password using email, reset code and new password. | Development-only Identity surface; antiforgery-protected. |
| `PATCH /api/v1/me` | Updates display name and preferred UI language (`pt-BR` or `en-US`). Does not accept account IDs or learning-language changes. | Authenticated learner with valid antiforgery token; implemented. |
| `GET /api/v1/dashboard` | Today's persisted plan and six persisted skill estimates for the authenticated learner. | Authenticated learner, own data; implemented. No CEFR score is inferred from the 0–10 estimate scale. |
| `GET /api/v1/study-plan/week` | Returns the current UTC date and seven consecutive days, Monday through Sunday, with persisted lessons in plan order. Each lesson includes its ID, activity code, title, detail, planned minutes and state. Days without a plan have an empty activity list. | Authenticated learner, own plans in their learning language. Read-only and `private, no-store`. |
| `GET /api/v1/progress` | Eight-week activity counts, current per-skill estimates and recent scored evidence (skill, difficulty, correctness and time; no answer text). At most 500 recent evidence records are included in the activity history. | Authenticated learner, own data; implemented. Estimate values are provisional, not CEFR or calibrated proficiency. |
| `POST /api/v1/vocabulary/cards` | Add a term and meaning in the learner's configured language. New cards are due today; the Music page uses the same contract to add original track vocabulary. | Authenticated learner; own data; duplicate normalized term returns 409. |
| `GET /api/v1/vocabulary/reviews?dueBefore=YYYY-MM-DD&limit=50` | Return the learner's due cards through an inclusive date; limit is 1–100. | Authenticated learner; own data; defaults to today and 50. |
| `POST /api/v1/vocabulary/cards/{cardId}/review` | Submit recall grade 0–5 and schedule the next review. Requires `Idempotency-Key` (1–100 ASCII letters/digits/`._:-`). | Authenticated owner; same key+payload replays the original result; reused key with a different card/grade returns 409. |
| `POST /api/v1/tutor/reply` | Return a bounded local synthetic tutoring hint, or one response in an original guided dialogue. | Authenticated learner; message is 1–1,000 characters. Optional `scenarioId` (`cafe-order` or `yesterday-story`) and `turn` (0–2) select a fixed dialogue stage; response may include `nextTurn`, `completed`, `personalized` (true only when the returned text used the opted-in summary), and a 20-minute protected `stateToken` required for later turns. `includeMyProgress` is explicit opt-in and defaults to false. When enabled, the API queries only the caller's eligible provisional skill focus, up to 24 recent miss signals grouped by distinct `(ActivityCode, ActivityVersion, Skill)` combinations from the last 90 days, saved weekly goal and count of repeatedly recalled vocabulary. Responses are `private, no-store`; no raw answer/history text is sent to a provider. The API stores no conversation, score or proficiency evidence, logs no raw message and calls no external provider. Invalid or out-of-order scenarios/stages return 400. A valid token can be replayed until expiry, but repeats create no learning evidence. |
| `GET /api/v1/activities` | List published, original activities for the learner's language; correct answers are not returned. | Authenticated learner; includes Grammar, Reading, Vocabulary and Speaking participation practice. |
| `GET /api/v1/activities/{activityCode}` | Retrieve one activity's prompt and, for Listening/Speaking content, its fixed speech script. | Authenticated learner; correct answers are not returned. |
| `GET /api/v1/speaking/history` | Return up to 20 of the caller's completed unscored speaking-practice sessions with activity code, catalog title when available and timestamps. | Authenticated learner; participation history only, no transcript or assessment score. Response is `private, no-store`. |
| `GET /api/v1/music/catalog` | List original/demo tracks available in the learner's language with rights summary. | Authenticated learner; no external catalog lookup. |
| `GET /api/v1/music/tracks/{trackCode}` | Retrieve original track lyrics, vocabulary, gap exercise and component-level rights metadata. | Authenticated learner; exercise answers are not returned. |
| `POST /api/v1/music/youtube/sessions` | Record a finished YouTube song (artist, title, mode, word counts, seconds). Grants XP, no proficiency evidence. | Configured owner, otherwise 404; CSRF and `Idempotency-Key` required. |
| `GET /api/v1/rastro/status` | Whether sending to Rastro is configured. | Configured owner, otherwise 404. |
| `POST /api/v1/rastro/sync` | Send the current progress snapshot now; 502 with a status when it was not received. | Configured owner, otherwise 404; CSRF required. |
| `POST /api/v1/activities/{activityCode}/attempts` | Start or replay an attempt. Requires `Idempotency-Key`; optional owned `dailyPlanItemId` starts/resumes its linked item. | Authenticated learner; same key/payload returns the existing attempt. |
| `PUT /api/v1/attempts/{attemptId}/answer` | Submit one bounded answer and receive deterministic feedback. Repeated submissions return the original result. | Authenticated owner; stores only correctness and timestamp, not answer text. Practice-only Speaking rejects text answers. |
| `POST /api/v1/attempts/{attemptId}/complete` | Complete a scored attempt with evidence, or a practice-only attempt without score/evidence. When linked to a plan, complete the item and make the next eligible item in the same plan available in the same save. | Authenticated owner; repeated completion replays the stored result. |

Music's original local-demo catalog and detail routes are implemented. Third-party playback/catalog integrations remain disabled pending rights, terms, credentials and cost review. Admin and Rastro routes remain future contracts. The API has an `EchoaAdmin` policy requiring the authenticated `Admin` role, but no provisioning path or admin endpoint; see `ADMINISTRATION_DESIGN.md` before adding a protected route.

The Dashboard repairs a plan for the current UTC date if a prior completion left linked items pending with no activity available or in progress. Older development fixture rows that have no linked activity code are skipped.

When creating a plan, the Dashboard uses the caller's last completion for each activity code and version. Each assessed skill contributes at most one published lesson: choose a version without evidence first, then rotate back to the least recently completed version. Short plans favor new evidence before repeats, then the weakest supported estimate and skills with fewer distinct completions. Plans of at least 60 minutes append one unscored Speaking practice, preferring scenarios the learner has not completed. The selected lessons share the configured duration, and a plan already saved for today keeps its contents.

The activity catalog is authored in code at version `v1` and contains original content. The deterministic scorer compares normalized answers to accepted strings. Scored text attempts store 0/1 evidence. Speaking offers three repeat-after-me scenarios. Attempts record participation with a null score, append XP and can complete a linked plan item. An optional recording remains in a browser Blob and is revoked after registration or when leaving the page. The session request contains only the activity and plan identifiers. Listening uses browser/device speech synthesis. Writing currently has controlled sentence compositions.

### Spaced review scheduler (v1)

Grades use a deterministic SM-2-inspired rule, with 0 meaning no recall and 5 meaning perfect recall. For grades 0–2, reset repetitions to zero and schedule one day later. For grades 3–5, schedule one day for the first successful recall, six days for the second, and thereafter round the previous interval multiplied by the ease factor (midpoint away from zero). After every grade, update ease as `max(1.3, ease + 0.1 - (5-grade) * (0.08 + (5-grade) * 0.02))`. Initial ease is 2.5. Cards cannot be reviewed before their due UTC date; intervals are capped at 3,650 days. Due dates are UTC calendar dates calculated from review time. Each successful review and its resulting schedule are saved in one database transaction; the unique per-learner idempotency key prevents a retry from scheduling twice, and a persisted revision field rejects concurrent stale updates. This first version has no adaptive difficulty or externally generated vocabulary.

Identity routes under `/api/v1/auth` are currently Development-only. `GET /api/v1/auth/csrf` returns an antiforgery request token for the `X-CSRF-TOKEN` header. The Identity API provides register, login, logout/refresh, confirmation, resend-confirmation and password-reset endpoints.

## Authentication and errors

Use ASP.NET Identity-backed cookies with HttpOnly/Secure/SameSite settings, anti-forgery validation for mutations, generic auth failure text, lockout and throttling. Account registration, email confirmation, password reset and MFA behavior need delivery/abuse controls before public launch. Do not expose password-reset existence or token values in logs.

The current development API maps ASP.NET Core Identity endpoints under `/api/v1/auth` only in Development. It enables confirmed-email sign-in, unique email, a 12-character password minimum and lockout after five failed attempts. Cookies are HttpOnly and SameSite Strict; mutating identity calls require the request token from `GET /api/v1/auth/csrf` in the `X-CSRF-TOKEN` header. CORS permits only localhost ports 3000 in Development. The Identity API also has framework bearer-token support; the browser client should use cookies and keep any authentication material out of localStorage. Production routes remain unmapped until a mail provider and signup policy are approved.

Development confirmation/reset messages are written as JSON files under `%TEMP%/echoa-dev-mail` on Windows (system temp directory elsewhere). These files contain one-time links/codes; keep the directory private and delete it when finished. The local sender does not make external network calls. The local database password in `appsettings.Development.json` and `.env.example` is intentionally limited to the loopback-only development Compose service; do not reuse it.

Return standard problem details with an application error code, trace ID and safe user-facing message. Never include stack traces, SQL, provider prompts, passwords, auth tokens or raw speech in responses/logs.

## Rastro contract (future)

No Rastro route is implemented. The proposal in `integrations/RASTRO_READ_ONLY_CONTRACT_PROPOSAL.md` limits a possible v1 to a versioned, on-demand, read-only projection after explicit scoped consent, opaque identity mapping and approved client authentication. Candidate fields are language, skill estimates with confidence/evidence count/update time, weekly scored-activity aggregates, and approved earned achievements; overall proficiency needs separate approval. Study hours are excluded because Echoa has no measured-duration evidence. Consistency is a game streak and must not be presented as learning evidence; no synthetic “last assessment” or “last sync” value should be inferred. Rastro must not write Echoa state or recalculate its learning rules. Purpose, identity linkage, authentication and privacy obligations remain unresolved, so implementation is gated.
