# Administration authorization and audit design

## Current state

The API uses ASP.NET Core Identity and learner endpoints resolve the authenticated user before accessing learner-owned data. The database model inherits `IdentityDbContext` and includes the standard Identity role tables. Role management is registered. The `EchoaAdmin` policy requires an authenticated principal carrying the server-managed `Admin` role and rechecks current role membership in the Identity store, so a forged or stale cookie claim cannot retain access after revocation. The API still exposes no admin endpoint and persists no administrative audit events. Role tables and a policy do not provide a complete administrative operating process by themselves.

There is no approved administrator provisioning path, admin operating policy, retention period for audit records, or definition of which support tasks may expose personal data. The demo learner seeder must never grant administrative access. Do not expose an admin page or endpoint until those foundations and the authorization tests below exist.

## Proposed authorization model

- Keep learners as the default identity. Registration, profile fields, request headers and development demo inputs must never assign roles or privileged claims.
- Use server-managed Identity roles and named authorization policies. Begin with one `Admin` role only when a trusted, reviewed out-of-band provisioning procedure is available. Do not introduce `Support` or finer-grained permissions until concrete staff workflows and data limits are approved.
- Require the named policy on every admin route at the route group boundary, then apply resource ownership and field-level restrictions inside handlers. A role grants access to an admin surface; it does not override learner data ownership rules.
- Never create a public “make admin” operation. Provisioning and revocation must require an authorized operator, strong authentication, a reason, and a separately auditable path. Emergency access must have an expiry and a post-event review.
- Return 401 for anonymous requests and 403 for authenticated learners without the role. Avoid route discovery or response details that disclose protected records.

## Administrative audit events

Before the first state-changing admin operation, add an append-only audit record with: event ID, UTC timestamp, actor user ID, action code, target type and opaque target ID, outcome, reason code, request trace/correlation ID, and a bounded metadata schema specific to that action. Do not store passwords, tokens, request bodies, learner answers, messages, transcripts, or unnecessary personal data.

Write each audit record in the same database transaction as its privileged mutation. If the audit write fails, fail the mutation. Application code must not expose update/delete operations for audit records; database permissions and backup controls must prevent ordinary application paths from rewriting history. Define retention, export, access review and tamper-evidence requirements before production use. Audit reads are themselves privileged and should be audited without recursively recording raw audit payloads.

## Required first-surface checks

When a specific admin workflow is approved, cover all of these before release:

1. Anonymous request receives 401; a signed-in learner receives 403; an explicitly provisioned admin receives only the intended capability.
2. Admin authorization does not bypass tenant/learner ownership or disclose unrelated accounts.
3. Registration, profile update, demo seeding, and malformed role claims cannot grant privilege.
4. Successful mutation and its audit event commit together; a forced audit-write failure rolls back the mutation.
5. Denied attempts and successful reads/writes have bounded audit events with no secrets or learner content.
6. Role grant, revocation, session/token behavior after revocation, and emergency expiry have integration tests.

## Implementation gate

The role-aware policy foundation is implemented. In-memory authorization tests cover anonymous, learner, admin, missing-role-claim and forged/stale admin-claim cases. A PostgreSQL integration regression exercises server-side role creation, assignment, claim generation and current-membership checks after revocation using the pre-revocation principal; it compiles but still needs a run against the isolated test database. The next implementation slice needs an approved out-of-band role provisioning/revocation process, then can add a harmless protected admin health/capability endpoint for end-to-end 401/403/authorized tests. Do not add learner search, export, moderation, account mutation, or Rastro access in that foundation. Add the append-only audit table/service before any state-changing admin route. PostgreSQL integration tests must use only the dedicated `echoa_integration_test` database.
