# Private hosted preview

Echoa uses **Supabase PostgreSQL only**, not Supabase Auth or the Data API. Its ASP.NET Core API keeps Identity accounts, session cookies and ownership checks. Deploying a database does not host the ASP.NET Core service or Next.js frontend.

## Supabase handoff

- Select a dedicated Echoa project; never point Echoa at another application's database. Keep the Data API disabled if Echoa is the only app, or keep the Echoa schema out of the exposed schemas. Do not put database credentials in Next.js or a browser variable.
- Create a private `echoa` schema, controlled by the migration role. Do not give `PUBLIC`, `anon`, `authenticated` or `service_role` access to that schema. Give a separate runtime role only database CONNECT, private schema USAGE and the table/sequence access required by the application, with no schema CREATE or role-administration permissions. Set default privileges for future tables/sequences as the migration owner. Scope all those grants to the dedicated Echoa project.
- Use the Supabase direct connection (where IPv6 is available) or the **Session pooler** on port 5432. Keep `SSL Mode=VerifyFull` with the appropriate trusted CA and host validation. Set `Search Path=echoa` in the Npgsql connection for **both** migrations and runtime.
- Use the API variable `ConnectionStrings__Echoa` for the runtime role. Apply the EF migrations separately using the migration role via `ECHOA_CONNECTION_STRING`; confirm the target before applying. The Development demo seed must remain off on hosted databases. Do not copy test users or test data.
- Confirm objects and the EF migration history are in `echoa`, the runtime role has only its intended permissions, and the public roles cannot query Echoa data. Then check the API's `/api/v1/health/ready`. Do not paste database passwords into chat or commit them.

## Enable hosted accounts explicitly

Keep the API in Production or Staging. Without the flag below, public account endpoints stay disabled. Keep frontend and API behind protected ingress while validating mail and account flows. Do not use Development settings on the internet.

| API variable | Purpose |
|---|---|
| `Echoa__HostedAuth__Enabled=true` | Enable hosted account routes. |
| `Echoa__HostedAuth__GatewaySecret` | Random server-only secret (at least 32 characters) shared with the Next.js BFF. All hosted API routes except exact health checks require it. |
| `Echoa__HostedAuth__PublicOrigin` | Public-facing HTTPS origin of the protected Echoa web preview. |
| `Echoa__HostedAuth__KeyDirectory` | Existing absolute path on a persistent encrypted volume with restrictive permissions for Identity keys. Confirm it stays writable and survives a restart. Share across replicas of the same environment; isolate staging and production. |
| `Echoa__HostedAuth__SmtpHost` and `__SmtpPort` under the same prefix | SMTP server using STARTTLS (normally 587, not implicit TLS on 465); verify outbound SMTP is allowed by the host. |
| `Echoa__HostedAuth__SmtpUsername`, `Echoa__HostedAuth__SmtpPassword`, `Echoa__HostedAuth__FromAddress` | SMTP credentials and approved From address; store secrets in the host. |

Set `ECHOA_API_URL` and the matching `ECHOA_GATEWAY_SECRET` on the **web server only**. The browser must never receive this secret. Protect the web preview separately and verify registration is inaccessible without preview access. Use an HTTPS backend URL; if the host terminates TLS before the app, configure trusted forwarded headers or private ingress explicitly, never accept proxy headers from arbitrary clients. Configure logging at the web/hosting edge to omit authentication query strings because confirmation links carry a token.

Before sharing a link: use a synthetic invited mailbox; verify registration, blocked sign-in before confirmation, confirmation delivered to the configured website, HTTPS cookies, failed/missing CSRF, login and logout, unknown-account recovery behavior, bad and replayed codes, cross-account protection, export and test-account deletion. In-app cancellation/export/deletion and the two learner isolation constraints remain tested on disposable databases.

Monitor the generic Identity mail-delivery warning. If SMTP fails, signup/resend/recovery keep neutral responses: confirm delivery in the synthetic mailbox rather than treating HTTP 200 as delivery.

## Optional: Rastro de Carreira and YouTube songs

Both features stay hidden until these server-only API variables exist.

| Variable | Value |
|---|---|
| `Echoa__Rastro__OwnerEmail` | Email of the one existing Echoa account allowed to use them. Create the account first. |
| `Echoa__Rastro__Url` | Full HTTPS address ending in `/api/integracoes/echoa`. |
| `Echoa__Rastro__Secret` | Random secret, at least 32 characters, equal to `ECHOA_INTEGRATION_SECRET` in Rastro. |

With only the email set, YouTube songs work and nothing is sent to Rastro.
