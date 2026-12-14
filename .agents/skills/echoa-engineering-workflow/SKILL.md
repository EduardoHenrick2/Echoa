---
name: echoa-engineering-workflow
description: Use when planning or completing an Echoa repository engineering task that needs audit, delegated work, validation, documentation, or a Git commit.
---

# Echoa engineering workflow

1. Read `AGENTS.md` and the relevant files in `docs/`; inspect the branch, status, and diff before editing.
2. Identify repository facts and the user's requested outcome. Do not assume unimplemented functionality or unconfigured external services are live.
3. Make a bounded plan. Delegate read-only research freely; assign file ownership before any parallel edits. Only the orchestrator integrates and commits.
4. Preserve existing user changes. Do not introduce external services, paid plans, or runtime dependencies without a concrete need and approval where required.
5. Implement only the requested scope. Add focused checks using existing infrastructure; never create a false claim that a check passed.
6. Update the relevant durable document and backlog with decisions, evidence, test results, limitations, and the next step.
7. Review `git status`, staged diff, whitespace, and secrets. Stage only the independent task's files. Make one descriptive commit per independent task on `main`. Keep `main` as the only persistent branch: if you create a temporary branch for tests or a new feature, delete it locally and on `origin` right after merging into `main`. Never force-push or perform unapproved production deployments.
8. Report changed files, exact validation performed, commit hash, push status, and unresolved items.
