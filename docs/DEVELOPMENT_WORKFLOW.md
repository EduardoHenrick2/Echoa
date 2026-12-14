# Development workflow

## Product build lifecycle

1. Re-read `AGENTS.md`, architecture, decisions, quality report and the current backlog phase. Inspect branch, status, recent commits and relevant code.
2. Plan a small vertical slice against approved product scope. Record assumptions and human gates in docs instead of inventing decisions.
3. Delegate bounded research or review to named agents. For concurrent edits, assign separate files/modules and use isolated worktrees/branches; agents never commit or push. Keep one parent integrator.
4. Implement only the current phase's accepted scope. Use synthetic fixtures for AI/media/auth tests. No provider calls, secrets, paid resources or production data in default tests.
5. Run formatting, lint, typecheck, build, focused tests and relevant security/accessibility checks that are configured. Record exact commands/outcomes. Fix failures and re-run.
6. Request an independent read-only review for meaningful/security-sensitive work. The author agent cannot be its sole reviewer.
7. Update domain docs/backlog to describe actual implementation and remaining risks.
8. Inspect status and diff, stage only one independent task, run applicable checks, commit descriptively, and verify the hash. Keep `main` as the only persistent branch: create temporary branches only for testing or developing something new, and delete them locally and on `origin` immediately after merging into `main`. Never force-push or perform unapproved production deployments.

## PostgreSQL API integration tests

The API integration suite runs against a dedicated disposable database named exactly `echoa_integration_test`. Set `ECHOA_TEST_CONNECTION_STRING` to that database before running `dotnet test Echoa.sln -c Release`. The test verifies the exact database name, drops and recreates only that disposable database, then applies migrations. Never point this variable at the local development database (`echoa`) or any shared environment. CI provisions a dedicated PostgreSQL 18.7 service for this job.

## Parallel work and ownership

The orchestrator assigns file ownership before edits. Prefer read-only parallel research/review when it removes a dependency; otherwise keep implementation sequential. Do not let multiple agents modify shared project files or run competing migrations/formatters. Consolidate changes in the parent branch after each worktree is reviewed.

## Long-running work and continuity

Use Codex Goal/continuation features only when exposed by the current host. Persist current phase, branch, commit, exact checks, blocked approval, and next executable task in `PROJECT_STATUS.md` and `IMPLEMENTATION_BACKLOG.md`. Session/cloud usage limits are account/host dependent; do not promise indefinite execution. On resume, re-audit the working tree and remote before continuing.

## Release and data safeguards

Never deploy, merge, provision paid/production services, delete user data, or send private learner/source data to external providers without the required authorization. External media integrations must be compliant with API terms and rights for each playback/text/translation/derivative/AI use. Keep secrets in environment/secret stores and redact them from logs.
