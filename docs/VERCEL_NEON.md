# Echoa on Vercel and Neon

The repository root is the Vercel project root. `vercel.json` deploys the Next.js web app
and the ASP.NET Core API (a non-root Docker container) as two Vercel Services in São Paulo.
The web server receives the API URL via a private service binding. Only the liveness
and connection readiness endpoints have direct ingress, behind deployment protection in
staging. The browser uses the existing Next.js BFF for learner and identity routes.

## Preview first

- Use a fresh, empty Neon database for Preview, not the default or production database.
  Do not copy production learner data. Provision a dedicated least-privilege runtime
  role per environment; give it no DDL or role-management privilege.
- Apply the idempotent and versioned EF migration script using the migration owner
  and a direct TLS connection. Set `search_path` to the private `echoa` schema.
  Give the runtime role access only to the app schema and required tables and sequences,
  read-only access to the EF history and SELECT/INSERT to the data-protection key table.
- Store the runtime Npgsql string in the Vercel secret `ConnectionStrings__Echoa`
  with `Search Path=echoa` and `SSL Mode=VerifyFull`. Use the intended database and
  an explicitly chosen environment. Never expose it in a client variable.
- Enable Vercel Authentication for all deployments during testing. Confirm an
  anonymous visitor is redirected, the app renders for authorized testers, both health
  endpoints respond, and unauthenticated learner requests cannot return private data.
  Readiness only verifies connectivity; check the migration history separately.

## Hosted accounts status

- Production (`https://echoa-two.vercel.app`) currently runs `Echoa__HostedAuth__Enabled=true`
  with `Echoa__HostedAuth__RequireConfirmedEmail=false`, `Echoa__HostedAuth__PublicOrigin=https://echoa-two.vercel.app`,
  matching `Echoa__HostedAuth__GatewaySecret` / `ECHOA_GATEWAY_SECRET`, and Neon Postgres
  Data Protection persistence (`PersistKeysInPostgres=true` + certificate secrets).
- Until transactional SMTP is configured (`Echoa__HostedAuth__SmtpHost`, `SmtpPort`,
  `SmtpUsername`, `SmtpPassword`, `FromAddress`), email-dependent routes (`/confirmEmail`,
  `/resendConfirmationEmail`, `/forgotPassword`, `/resetPassword`) return `503`
  (`email_delivery_not_configured`).
- Once an authenticated transactional-email provider is configured in Preview and verified
  end-to-end (delivery, confirmation, recovery, CSRF, and session survival across restarts),
  set `Echoa__HostedAuth__RequireConfirmedEmail=true` in Preview and then Production. See also
  the hosted auth verification list in [HOSTED_PREVIEW.md](HOSTED_PREVIEW.md).
