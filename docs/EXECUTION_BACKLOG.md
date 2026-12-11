# Echoa execution backlog

This file was created on 2026-12-11 because the requested execution backlog path did not exist. Items below reflect the inspected checkout; they do not reconstruct missing historical status.

## Next actions

1. **Complete Dashboard validation — done.** Web typecheck, lint, unit tests, production build, production E2E and synthetic data-backed browser checks passed. `5.0–5.3` example milestones remain confined to the labeled development preview; real learner views expose only the supported current estimate.
2. **Review the Dashboard visual spec — done.** Desktop and mobile states were compared with both references. Shared keyboard focus styling and visual contrast were inspected; the Dashboard keeps music widgets out and preserves real progress data integrity.
3. **Continue with other screens.** Stage 2 consolidated the primitives and completed Lessons, Vocabulary and the Music catalog. Next, review the Music track-detail route, then continue one screen at a time through Tutor, Progress, Goals, Agenda, Profile and Achievements without removing working behavior.
4. **Finish Tutor WIP separately.** Review and validate the progress opt-in/personalized fixed-response behavior. Keep its source, tests and documentation changes out of visual redesign commits.
5. **Run PostgreSQL checks only with an isolated test database.** Use only `echoa_integration_test` per `docs/DEVELOPMENT_WORKFLOW.md`; do not run its reset/migration tests until the disposable database has been positively identified.

## Commit boundary

The remaining working-tree changes include Tutor WIP and a 503 E2E regression correction in the same Playwright file. Dashboard and Lessons source, plus the reusable pixel primitives, were isolated in explicit-path commits after validation. Keep the working tree and stash intact; never commit the whole index. Do not push, merge to `main`, or deploy as part of this backlog.
