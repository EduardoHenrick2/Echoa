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

## 2026-12-11 — Prepare a 2D pixel-art visual redesign

- **Status:** Direction accepted by the user; detailed visual specification and reference assets are pending from the user's other machine.
- **Context:** The current implementation follows the earlier high-fidelity dashboard reference and has been reviewed and validated. The user now wants the next design iteration to feel more 2D and pixelated; the supporting design material is not in this checkout.
- **Decision:** Record 2D/pixelated as the next visual direction. Do not invent a new palette, typography, pixel scale, component style or layout from the short description alone. Once the references are available in the repository, inspect them, update the visual specification and implement the redesign as a separate reviewed phase. Keep the existing Dashboard rule: no music player, artist imagery or album art there.
- **Consequences:** The current design remains the shipped working baseline in this branch. The next machine should first fetch this branch and bring the visual references into the repository; this redesign has not yet been implemented.

## 2026-12-11 — Use supplied dashboard references for the first visual slice

- **Status:** Accepted for the Dashboard visual pass.
- **Context:** The user supplied the primary pixel-art Dashboard reference and a supplementary retro wireframe in this session. They are now stored in `docs/design-references/` so future reviews use the same source material.
- **Decision:** Treat the first image as the Dashboard hierarchy/art direction and the second as a secondary source for compact retro details. Do not reproduce the second image's music player, cassette, portrait, or album-art elements in the Dashboard. Preserve the existing Echoa E/wave mark and companion character. Authenticated journey/proficiency visuals must use real learner estimates and must not invent milestone history.
- **Consequences:** The Dashboard can now be compared directly with the supplied design. The implementation remains a responsive data-backed product screen; the reference screenshots are documentation only, never shipped as page artwork.

## 2026-12-11 — Consolidate shared pixel interface primitives

- **Status:** Accepted for incremental frontend implementation.
- **Context:** The Dashboard pixel treatment is implemented, and the next ready screen is the existing Lessons catalog. The API catalog contains published activity content and difficulty/practice metadata, but does not include a learner's per-activity attempt history.
- **Decision:** Keep a single shared CSS token source and provide reusable panel, button, progress, badge, icon, section-header and loading/empty/error primitives. Apply them to Lessons while keeping its existing routes and API behavior. Filter only by skills returned from the API, and direct learners to Evolution for evidence-backed progress. Do not invent item completion or progress percentages until a learner-scoped API contract supports them.
- **Consequences:** Visual treatment can be expanded screen by screen without duplicating primitives. `/licoes/[activityCode]` and the activity APIs remain unchanged; progress details stay in Evolution for now.
