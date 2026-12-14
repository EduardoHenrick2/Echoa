# Echoa engineering instructions

## Repository facts
- Stack: Next.js / React / TypeScript / Tailwind CSS web app (`apps/web`), ASP.NET Core / C# (.NET 10 LTS) modular monolith API (`apps/api`, `src/`), and PostgreSQL 18 with EF Core 10 LTS migrations.
- Follow `docs/ARCHITECTURE.md` and `docs/DECISIONS.md`.
- Keep the Dashboard aligned with the approved 2D/pixel-art visual direction and enforce the explicit rule that Dashboard contains no music player, artist imagery, or album art; Music owns those experiences.
- Build and refine the product incrementally by the phase backlog. Do not fabricate unavailable credentials, media licenses, legal decisions, learner data, or production integrations.

## Work rules
- Start by reading `docs/PROJECT_STATUS.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, and the relevant domain docs. Inspect Git status and preserve pre-existing changes.
- Keep the parent agent as the sole integrator and Git committer. Subagents must not commit, push, merge, or edit overlapping files. Delegate read-only work freely; delegate edits only with explicit file ownership.
- Prefer one writer per file. Return concise findings with paths and evidence. The orchestrator reviews and integrates all changes.
- Do not force-push `main`, deploy unapproved production changes, delete user data, or introduce paid services without explicit authorization.
- Add runtime dependencies only for an approved module and concrete use case; record current stable compatible versions. Never commit credentials, tokens, private prompts, or generated secrets.
- Do not send private source code to external model providers. External tooling that reads source must be explicitly reviewed and scoped.

## Validation and Git
- Discover actual build, lint, typecheck, test, migration, and E2E commands from repository manifests before claiming they exist or running them.
- Never claim an unrun check passed. Report checks honestly with exact scope and environment limits.
- Before each commit, inspect status and diff, stage only the task's files, run applicable checks, and make one descriptive commit per independent task. Keep `main` as the only persistent branch; create temporary branches only when testing or building something new, and delete them locally and on `origin` immediately after merging into `main`. Avoid destructive history rewrites.
- Do not claim completion when a required check, review, push, or authorization remains pending.

## Long-running work
- Follow `docs/DEVELOPMENT_WORKFLOW.md`. Keep durable state in the small domain-specific docs under `docs/`; record the next concrete step in `docs/IMPLEMENTATION_BACKLOG.md` before a session ends.
