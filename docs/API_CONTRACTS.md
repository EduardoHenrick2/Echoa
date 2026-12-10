# API contracts

## Conventions

- Base path: `/api/v1`. JSON, UTF-8, UTC RFC 3339 instants, opaque UUID identifiers.
- Success and error shapes are stable and documented; validation errors use `application/problem+json` with field-level details that contain no secrets.
- Authenticated routes derive learner identity from the authenticated principal, never a caller-supplied user ID. Check ownership on every learner-owned resource.
- List routes use bounded pagination and stable ordering. Use request IDs and idempotency keys for result submission.
- OpenAPI is generated from the API and checked into or published from CI once the API scaffold exists.

## Initial vertical slice (planned)

| Method and route | Purpose | Access |
|---|---|---|
| `GET /api/v1/health/live` | Process liveness only. | Public, no sensitive dependency details. Implemented. |
| `GET /api/v1/health/ready` | Readiness including PostgreSQL connectivity. | Internal/operational surface; do not disclose connection data. Implemented; returns generic 503 while DB is unavailable. |
| `GET /api/v1/me` | Current account/profile summary. | Authenticated learner. |
| `GET /api/v1/dashboard` | Daily plan, journey summary, competency estimates and insight assembled from persisted data. | Authenticated learner, own data. |
| `GET /api/v1/activities` | Available activity definitions filtered by language/skill. | Authenticated learner; published content only. |
| `POST /api/v1/activities/{activityId}/attempts` | Start attempt with a server-issued idempotency key. | Authenticated learner. |
| `POST /api/v1/attempts/{attemptId}/answers` | Submit an answer and return deterministic feedback. | Authenticated owner; bounded payload/rate. |
| `POST /api/v1/attempts/{attemptId}/complete` | Finalize score and append learning evidence transactionally. | Authenticated owner; idempotent. |
| `GET /api/v1/vocabulary/reviews?dueBefore=...` | Due review items. | Authenticated learner, own items only. |
| `POST /api/v1/vocabulary/{itemId}/reviews` | Record recall grade and calculate next due date. | Authenticated owner; idempotent. |

These are contracts to implement in phases, not claims that endpoints already exist. Music, AI tutor, admin, and Rastro routes need authorization, rights, provider and product requirements before they are exposed.

## Authentication and errors

Use ASP.NET Identity-backed cookies with HttpOnly/Secure/SameSite settings, anti-forgery validation for mutations, generic auth failure text, lockout and throttling. Account registration, email confirmation, password reset and MFA behavior need delivery/abuse controls before public launch. Do not expose password-reset existence or token values in logs.

Return standard problem details with an application error code, trace ID and safe user-facing message. Never include stack traces, SQL, provider prompts, passwords, auth tokens or raw speech in responses/logs.

## Rastro contract (future)

Only after the Rastro integration is authorized, expose a scoped read-only learner progress projection with explicit learner consent/linking and fields such as language, skill estimates with confidence, consistency, study time, milestones, last assessment and last sync. Version the schema; sign/authenticate calls; rate-limit; audit access; do not recalculate Echoa's learning rules in Rastro. Authentication and identity linkage remain unresolved.
