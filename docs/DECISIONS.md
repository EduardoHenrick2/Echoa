# Engineering decisions

Record durable choices with date, status, context, decision, and consequences. Product scope from the master build prompt is approved; vendor access, commercial/legal policy, and launch behavior that the prompt leaves open are not inferred here.

## 2026-12-10 — Use a modular monolith for the first release

- **Status:** Accepted.
- **Context:** The master build prompt specifies Next.js, ASP.NET Core, PostgreSQL and advises against microservices without a concrete need.
- **Decision:** Keep a separately buildable Next.js web app and a layered ASP.NET Core modular monolith with Domain, Application, Infrastructure and API responsibilities. Use HTTP contracts across the web/API boundary and application interfaces/domain events inside the backend.
- **Consequences:** Initial operations are simpler; module boundaries, data ownership and explicit contracts still allow later extraction if measured needs justify it.

## 2026-12-10 — Pin development to supported LTS server components

- **Status:** Accepted for initial implementation; verify exact patch versions when package manifests are created.
- **Context:** .NET 11 is newly released STS, while .NET 10 and EF Core 10 are LTS. PostgreSQL 19 has just shipped; an established supported major is safer until driver compatibility is verified.
- **Decision:** Target .NET 10 LTS / EF Core 10 LTS and PostgreSQL 18 initially. Pin a current stable Next.js release that supports the installed Node LTS. Do not pin guessed versions or broadly update packages.
- **Consequences:** Favor support window and ecosystem maturity over the newest major release; review supported releases before each upgrade.

## 2026-12-10 — Keep learning evidence and game progression separate

- **Status:** Accepted.
- **Context:** The product prompt explicitly distinguishes XP, game level and language proficiency.
- **Decision:** Store XP/achievements independently from evidence-backed proficiency estimates and confidence. Activity completion alone cannot increase proficiency.
- **Consequences:** Progress UI must label game rewards and assessed learning separately; the estimation algorithm needs independent tests and versioning before use.

## 2026-12-10 — Require rights at each media-use layer

- **Status:** Accepted.
- **Context:** Video embedding does not establish rights to display, synchronize, translate, adapt lyrics or send them to AI.
- **Decision:** Model playback, timed text, translation, derivative exercises and AI processing as separately granted uses. Use original or documented licensed demo content. Keep third-party media adapters disabled until access/rights are confirmed.
- **Consequences:** No scraping or implied song catalog; production Music launch depends on documented licenses and API compliance.

## 2026-12-10 — No external personal-data integrations by default

- **Status:** Accepted.
- **Context:** The product may process account details, learner records, text, voice and conversations. The target age, lawful basis, retention and provider terms are unknown.
- **Decision:** Provide provider ports and synthetic/local development fakes. Do not send learner data to hosted AI, speech, email, analytics or storage services without a documented privacy review and specific authorization.
- **Consequences:** Real tutor, speech, email, verification and recovery integrations remain gated; the domain can be developed and tested with local fakes.

## 2026-12-10 — Original local-only music demonstration

- **Status:** Accepted for the initial demo slice.
- **Context:** The approved product requires a music-learning experience, while third-party catalogs, media rights and provider credentials remain unapproved.
- **Decision:** Provide one original Echoa verse, a locally synthesized instrumental backing, browser/device spoken lyrics, a cloze attempt and contextual vocabulary. Store separate rights metadata for audio, lyrics, translation and AI processing. Do not call a third-party media catalog or use unlicensed lyrics.
- **Consequences:** The demo proves the learning flow without implying a licensed catalog integration. Browser speech synthesis may rely on a voice supplied by the user's device/browser; terms and availability vary. Production playback providers and recorded media require a separate review.
