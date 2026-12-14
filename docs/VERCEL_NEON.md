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

## Hosted accounts gate

Leave hosted accounts off until email and session tests pass. Do not enable demo data.
With the gate off, the sign-in form reports that accounts are not yet enabled;
the CSRF route returns a non-cacheable 503 with no token or cookie. Identity
routes and the production database are not opened by this status response.
Configure these as host-side variables; production and preview must use separate secrets:

- `Echoa__HostedAuth__PersistKeysInPostgres=true` and a password-protected RSA PFX in
  `Echoa__HostedAuth__KeyCertificatePfxBase64`, with its password in
  `Echoa__HostedAuth__KeyCertificatePassword`. The certificate encrypts ASP.NET
  keys at rest in Neon. Back up it and its password separately in the team's secret
  manager before launch. Keep the certificate available while keys encrypted with it
  are in use. Do not silently replace it on each deployment.
- `Echoa__HostedAuth__PublicOrigin` must be the actual HTTPS web origin.
- `Echoa__HostedAuth__GatewaySecret` and `ECHOA_GATEWAY_SECRET` must match and stay
  server-only. Verify the Vercel service binding uses HTTPS before enabling this check.
- Set `Echoa__HostedAuth__SmtpHost`, `Echoa__HostedAuth__SmtpPort` (STARTTLS),
  `Echoa__HostedAuth__SmtpUsername`, `Echoa__HostedAuth__SmtpPassword` and
  `Echoa__HostedAuth__FromAddress` from an authenticated transactional-email
  provider; do not reuse a personal mailbox password.

When those checks are satisfied, enable `Echoa__HostedAuth__Enabled` only in a
protected preview first. Verify email delivery, registration, confirmation, login,
recovery, CSRF, and that sessions survive deployment restarts. Then apply the same
release to a separate production database using production-only configuration and
verify it before opening public signup. See also the hosted auth verification list
in [HOSTED_PREVIEW.md](HOSTED_PREVIEW.md).

### Invited sign-in without mail

Only the branch `codex/echoa-private-login-test` in the Vercel Preview
environment reads the isolated `EchoaPreviewPilot` settings. Enable
`EchoaPreviewPilot__Enabled` and `ECHOA_PREVIEW_PILOT_ENABLED`, set a UTC
expiry in `EchoaPreviewPilot__Until`, and set the same server-only
secret in `EchoaPreviewPilot__GatewaySecret` and
`ECHOA_PREVIEW_PILOT_GATEWAY_SECRET`. It uses only `echoa_preview`
and `echoa_preview_runtime` with encrypted session keys. The preview
hides signup and recovery; the API blocks those routes independently.
Provision only synthetic accounts with temporary credentials.
Do not promote this preview, reuse a production account or enter sensitive data.
