# Echoa execution backlog

This file was created on 2026-12-11 because the requested execution backlog path did not exist. Items below reflect the inspected checkout; they do not reconstruct missing historical status.

## Next actions

1. **Complete Dashboard validation — done.** Web typecheck, lint, unit tests, production build, production E2E and synthetic data-backed browser checks passed. `5.0–5.3` example milestones remain confined to the labeled development preview; real learner views expose only the supported current estimate.
2. **Review the Dashboard visual spec — done.** Desktop and mobile states were compared with both references. Shared keyboard focus styling and visual contrast were inspected; the Dashboard keeps music widgets out and preserves real progress data integrity.
3. **Continue the screen-by-screen pixel review.** Dashboard, Lessons, Vocabulary, Music catalog/detail, Tutor, Evolution, Goals, Achievements, Profile, authentication and activity sessions now use the shared pixel UI. Agenda has a separate in-progress change in the working tree; preserve that WIP and wait for a safe integration handoff before changing or committing it.
4. **Finish Tutor WIP separately.** Review and validate the progress opt-in/personalized fixed-response behavior. Before integration, make sure consent can be revoked during an active scenario and repeated attempts of one activity/version are not described as independent difficulty evidence. Keep its source, tests and documentation changes out of visual redesign commits.
5. **Complete production safety decisions before hosting.** The in-memory per-process auth limiter needs a trusted-proxy and horizontal-scaling plan; backup/restore needs explicit RPO/RTO and a verified recovery run. Do not provision or deploy while those operational conditions are unknown.
6. **Run PostgreSQL checks only with an isolated test database.** Use only `echoa_integration_test` per `docs/DEVELOPMENT_WORKFLOW.md`; do not run its reset/migration tests until the disposable database has been positively identified.
7. **Close remaining QA gates before production.** Playwright runs axe WCAG 2.1 A/AA scans across ten representative routes, six authentication form states, four authenticated lesson-session states, and seven additional empty/401/recovery states across Evolution, Achievements, Vocabulary, Goals and Music. The latest two accessibility suites pass in local Chromium development. Continue broader state and browser/device coverage; confirm GitHub secret-scan settings, trusted proxy/rate-limit topology, and backup/restore RPO/RTO. Do not treat their absence as a successful production-readiness review.
8. **Resolve Rastro integration gates before implementation.** `docs/integrations/RASTRO_READ_ONLY_CONTRACT_PROPOSAL.md` records the current data inventory and a consented, read-only v1 proposal. Product/privacy must decide purpose, scope, minors, retention/deletion, opaque identity, and client authentication; security must review revocation, isolation, caching, and audit behavior. No endpoint, credential, sync job, or external account has been created.

## Commit boundary

The remaining working-tree changes include Tutor WIP and a 503 E2E regression correction in the same Playwright file. Dashboard and Lessons source, plus the reusable pixel primitives, were isolated in explicit-path commits after validation. Keep the working tree and stash intact; never commit the whole index. Do not push, merge to `main`, or deploy as part of this backlog.
