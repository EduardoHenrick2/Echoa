# Echoa execution status

Last verified: 2026-12-11 (America/Sao_Paulo).

## Git and preserved work

- Branch: `codex/echoa-autonomous-development`.
- The Dashboard, shared pixel system, Lessons, Vocabulary and their QA records are isolated in explicit-path commits on `codex/echoa-autonomous-development`. No unmerged paths remain and no push was made.
- Safety stash `wip tutor progress opt-in before remote sync` remains present and untouched.
- Tutor WIP remains staged/unstaged across its source, tests and documentation; `src/Echoa.Application/Tutor/TutorLearnerContext.cs` is untracked. `apps/web/e2e/tutor.spec.ts` still combines Tutor coverage with the independent 503 retry regression and remains outside the visual commits.
- Changes identified are the Tutor progress opt-in/personalization implementation, its API and application tests, and related AI/API/status/backlog documentation. `apps/web/e2e/tutor.spec.ts` also contains the independent Metas/Evolução 503 regression correction described below. The syntax correction and `HasPersonalizableSignal` adjustment in the application test/API files are part of the Tutor work.
- The pixel UI primitives and Lessons catalog were isolated into separate explicit-path commits after validation. The mixed Tutor E2E file and Tutor source/test work remain untouched by those commits. No push was made.

## E2E failure investigation

The previous Metas and Evolução tests returned 503 for the first intercepted request and 200 for every later request. The Playwright web server runs Next.js in development, where React Strict Mode may repeat an effect during mount. A repeated initial request therefore got the mock 200 before the user selected retry, and the page correctly moved to success. This was a test-mock assumption, not an application cache/fallback defect.

Both mocks now return 503 until the explicit retry action, then return 200. The tests assert the error state while the initial request(s) fail and verify a new request and successful recovery after retry. Both tests pass against development and production servers. No application screen code was changed for this issue.

## Validation on this workstation

- Node.js `26.13.1`, npm `11.20.0`; repository target is Node 24. `npm ci` installed 355 packages; npm reported 0 vulnerabilities and peer-range warnings for ESLint 10 versus Next plugins declaring support through ESLint 9.
- .NET SDK `10.0.405` is available at the repository work tools path; the global `dotnet` resolves to 11.0.100 and does not satisfy `global.json`.
- Playwright Chromium was installed in the user Playwright cache. Docker is installed but its daemon is stopped; `psql` is not installed. No database was inspected or used.
- Passed: `npm run typecheck`, `npm run lint`, `npm test` (7/7), `npm run build`, API Release build (0 warnings/errors), and Application Release tests (73/73).
- Passed: affected Metas/Evolução E2E cases in development (2/2) and production (2/2); full non-authenticated production E2E suite (15 passed, 1 authenticated case skipped because the isolated PostgreSQL test setup was unavailable).
- PostgreSQL integration tests remain unrun until an explicitly identified disposable `echoa_integration_test` database is available and validated.

## Visual inventory and references

- Routes: Dashboard `/`; Agenda `/agenda`; Achievements `/conquistas`; sign-in `/entrar`; Progress `/evolucao`; lesson catalog/session `/licoes` and `/licoes/[activityCode]`; Goals `/metas`; Music catalog/detail `/musicas` and `/musicas/[trackCode]`; Profile `/perfil`; Tutor `/tutor`; Vocabulary `/vocabulario`.
- Shared views include `dashboard-view`, `activity-catalog-view`, `activity-session-view`, `auth-form`, `echoa-brand`, `goals-view`, `progress-view`, `music-catalog-view`, `music-track-view`, `profile-view`, `tutor-view`, `vocabulary-view`, `achievements-view`, and `speaking-practice-view` under `apps/web/src/components/`.
- The Dashboard combines navigation, journey artwork, daily plan, insight and progress/skill panels. Music has its own catalog, track detail, playback and vocabulary components. Tutor, Goals and Progress use dedicated views.
- `globals.css` defines a dark navy/cyan/violet palette and shared shell styles. The audited palette is now documented with 4px pixel step, 4px panel corners, 2px control corners, and a hard 3px frame shadow. Dashboard journey, Music vocabulary and Speaking also have CSS modules. Body typography remains Arial/Helvetica; pixel lettering is not added because no display font is bundled.
- The current Dashboard visual pass scopes flat frames, crisp control edges and the small block treatment to `.app-shell`; Music and other module styles are not globally replaced. The journey illustration and E/wave SVG are retained. Authenticated Dashboard journeys now place only the real fluency estimate on the route. The four sample steps remain only in the clearly labeled development preview.
- The supplied references are now stored at `docs/design-references/echoa-dashboard-primary-reference.png` and `docs/design-references/echoa-retro-supplementary-wireframe.png`. They are documentation references, not application artwork. The second wireframe's cassette/player, portrait and music widgets remain excluded from Dashboard.
- Dashboard was visually reviewed at 1440×900, 390×844 and 334×796. A local isolated mock response verified the 5.1 meter value, omitted preview/CEFR labels for authenticated data, kept the marker inside the journey panel, and produced no horizontal overflow. The mock did not contact a database.
- The first Dashboard visual slice passed the configured web typecheck, lint, unit tests, production build and production E2E suite. Focus styling inherits the shared 3px white outline with cyan halo; visual review at desktop and narrow widths found no horizontal overflow. Real learner loading/error behavior remains covered by the existing app flow and was not redesigned in this slice.
- Stage 2 consolidates global color/type/spacing/radius/elevation/motion tokens and adds shared Pixel UI primitives. The Lessons catalog now adopts those primitives and derives skill categories/counts from API data; per-activity progress is not returned by the current catalog API, so the UI links to evidence-backed Evolution instead of inventing item states.
- Stage 2 plus subsequent Lessons, Vocabulary and Music catalog slices passed web typecheck, lint, seven Node tests, production build, and full production E2E (22 passed; one authenticated/database-dependent test skipped). Dedicated E2E covers six viewports on all three catalogs, no horizontal overflow, skill filters, keyboard retry/grade actions, empty/401 states, add-card and reduced motion. Contrast ratios for the shared palette are 16.34:1 (primary text), 8.22:1 (muted text), 11.07:1 (cyan on surface), and 11.56:1 (button text on cyan). No database was contacted.
- Music track detail now uses the shared pixel panels, section headers, controls, badges, and loading/error states. The local player, original lyrics, Listening attempt, vocabulary save, rights metadata, API contracts and database remain unchanged. Typecheck, lint, seven Node tests, production build and full production E2E passed; E2E: 23 passed, one authenticated/database-dependent test skipped. The new detail test checks rights disclosure and no horizontal overflow at 334, 390, 640, 768, 1024 and 1440px. No database was contacted. Next screen: Tutor.
- Tutor's existing conversation is now framed with shared Pixel UI, the shared Echoa mascot, and responsive square conversation panels. The UI explicitly says the Tutor is a local demo without an LLM. Existing deterministic scenarios, corrections, 1,000-character bound, retry behavior and optional progress consent remain unchanged. New synthetic E2E covers long input/output, six viewport widths, a recoverable 503, empty input, visible keyboard focus and reduced motion; desktop/mobile screenshots were reviewed. Typecheck, lint, seven Node tests, production build and full production E2E passed (25 passed, one authenticated/database-dependent test skipped). No database was contacted. Next visual screen: Evolution.
