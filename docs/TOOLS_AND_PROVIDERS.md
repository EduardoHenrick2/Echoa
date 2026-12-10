# Tools and AI providers

Assessment date: 2026-12-10. Repository state at assessment: empty application repository. Project-specific fit, versions, benchmarks, endpoint uptime, data terms, model context limits, and provider pricing therefore cannot be validated as production choices. Recheck vendor terms and current limits before use.

## Decision summary

- **Installed/configured for the repository:** Codex project instructions, native named agent roles, and one Agent Skills workflow. No product or third-party package dependency.
- **Connected capability used:** the existing authenticated GitHub connector in Codex. It reported repository push access. No PAT or credential was added to the repo.
- **Not configured:** extra MCP servers, hosted LLM APIs, local model runner, browser test dependencies, Storybook, Promptfoo, or code indexing. The repo has no code or stack on which to validate them.
- The Codex primary model remains the user's configured model. No provider was added as a fallback or limit workaround.

## Requested repositories

| Project | Purpose and fit | License / requirements / cost | Risk and decision |
|---|---|---|---|
| [openai/skills](https://github.com/openai/skills) | Official skills catalog; useful as a source of workflow patterns for Codex. | Repo contents are mixed; verify the license of each skill. Local skill folders need no runtime beyond any scripts they include. | **Reviewed, not installed wholesale.** Skills are executable instructions/scripts and must be inspected individually. This repo has one narrow local workflow skill. |
| [VoltAgent/awesome-codex-subagents](https://github.com/VoltAgent/awesome-codex-subagents) | Large community catalog of Codex roles; useful for discovering role ideas. | Repository advertises MIT; individual files may have separate provenance. No runtime requirement for TOML role definitions. | **Reviewed, not copied.** Large catalogs create overlap and stale or unsafe instructions. The ten roles here are tailored to requested domains and project facts. |
| [shinpr/awesome-codex-workflows](https://github.com/shinpr/awesome-codex-workflows) | Curated index of Codex workflow projects and recipes. | No additional runtime to read the index; license/reuse rights for the index and linked projects need checking before copying. | **Reference only.** Useful for discovery, not a required runtime component. Avoid transplanting whole workflows into an empty repo. |
| [agentsmd/agents.md](https://github.com/agentsmd/agents.md) | Portable `AGENTS.md` convention for repository guidance. | Readable Markdown; no runtime dependency. Confirm current spec/repository terms if redistributing materials. | **Adopted as the interoperable guidance pattern** through `AGENTS.md`; kept concise and based on observed facts. |
| [mrlupien-ai/free-llm-apis](https://github.com/mrlupien-ai/free-llm-apis) | Directory of claimed free hosted APIs and local open-weight models, synced frequently from its upstream catalog. | Directory currently states MIT; each provider/model has separate API terms and model license. Hosted providers require accounts/keys; local models require downloaded weights and hardware. | **Not used as a source of credentials or fallback routing.** Free tiers, IDs, quotas, context limits, tool calling, latency, retention, and geographic processing change rapidly. A live endpoint may still log prompts or have weak service guarantees. Reassess candidates only against an approved Echoa data policy and workload. |
| [yamadashy/repomix](https://github.com/yamadashy/repomix) | Packs a repository into an LLM-readable bundle; CLI and optional MCP. | MIT; Node.js/npm tooling. No hosted service required in local CLI mode; remote MCP mode exposes repo-reading tools. | **Not installed.** No codebase to pack. Generated bundles can disclose secrets or proprietary code when pasted/sent externally; configure excludes and review output first. |
| [oraios/serena](https://github.com/oraios/serena) | MCP tools for semantic symbol lookup/refactoring using language-server support. | Serena application is GPL-3.0-or-later; SolidLSP component is MIT. Requires Python/`uv` and supported language servers; local operation has no stated service fee. | **Not installed.** No language or code to index. It reads and can edit source; review GPL distribution implications and scope/permissions before adoption. |
| [upstash/context7](https://github.com/upstash/context7) | MCP/API for version-aware library docs and examples. | MCP package advertises MIT; Node.js runtime (current manifest says Node >=20.18.1); optional API key for increased limits. | **Not configured.** Could help once dependencies are selected, but it sends library queries to an external service; its docs do not replace version-pinned official docs. No project dependency currently benefits from it. |
| [microsoft/playwright](https://github.com/microsoft/playwright) | Browser automation/test library for Chromium, Firefox, and WebKit. | Apache-2.0; Node, Python, .NET and Java packages exist; browser binaries consume disk/CI time. Local usage is free, hosted CI cost depends on runner. | **Recommend evaluating the library once a web UI exists.** It can cover browser flows, responsive viewports, and screenshots. Add only the binding matching the selected stack. |
| [microsoft/playwright-mcp](https://github.com/microsoft/playwright-mcp) | MCP interface for agent-driven browser interaction through Playwright. | Project repository and package/runtime requirements should be rechecked before install; browser/runtime footprint applies. | **Deferred.** It overlaps Playwright test automation. For repeatable quality gates, prefer ordinary Playwright tests first; add MCP only if interactive agent browser control proves a separate need. |
| [promptfoo/promptfoo](https://github.com/promptfoo/promptfoo) | CLI/library for LLM prompt/model evals and red teaming. | MIT; Node/Python installation options; local CLI is free, provider API calls may cost money. Optional cloud features/telemetry have additional data flows. | **Deferred until an AI feature and evaluation dataset exist.** Useful for regression and adversarial tests, but model outputs need carefully scoped fixtures. Do not send private source, prompts, or user data to hosted features without approval. |
| [storybookjs/storybook](https://github.com/storybookjs/storybook) | Isolated component development, documentation, and visual testing. | MIT; requires an adopted frontend framework, adds dev dependencies and build/runtime overhead. Core tooling is free; hosted add-ons may be paid. | **Deferred until a reusable UI exists.** No frontend currently exists, so installing now would choose a framework prematurely. |
| [github/github-mcp-server](https://github.com/github/github-mcp-server) | Official MCP tools for repository, issue, PR, and Actions operations. | MIT; local server supports OAuth or token-based auth; tool availability is governed by granted GitHub permissions. | **Not duplicated in `.codex/config.toml`.** The connected GitHub app already provides this task with authenticated repo tools. If a local server is later needed, use OAuth or narrowly scoped repository access and disable unused write tools. |

## Local, hosted, and free API comparison

| Option class | Privacy / data flow | Availability, cost, and latency | Capability evidence and current decision |
|---|---|---|---|
| Codex primary model | Governed by the user's current Codex account and settings; this setup did not add a separate data path. | Account plan, usage limits, and model availability apply. | Preserved as primary. No alternate provider is configured. |
| Local open-weight model via Ollama or LM Studio | Inference can remain on the machine after weights are downloaded; model pulls and optional telemetry still involve network access. | No per-call provider bill; hardware, memory, power, setup, and model-license constraints apply. | Not benchmarked on this host and no model/VRAM evidence recorded. Structured tools, coding quality, context length, and latency vary by model. Revisit for a defined offline/privacy requirement. |
| Hosted free-tier APIs catalogued by `mrlupien-ai/free-llm-apis` | Prompts and responses leave the machine and may be retained/processed under provider-specific terms. | “Free” can mean quota-limited, rate-limited, revocable, region-limited, or conditional on account/credits; uptime is not assured. | No candidate approved. Compatibility claims and model IDs should be tested with synthetic data; do not route private code or learner data. There is no verified apples-to-apples latency/context/tool-use benchmark for Echoa. |
| Paid hosted APIs | Same external data flow; contractual retention, region, training, and DPA terms must be checked per provider/account. | More predictable limits may still incur usage charges. | Requires an actual product need, budget and explicit data approval; none requested or configured. |

The free API directory publishes rapidly changing provider/model data and periodic status, but those records cannot establish Echoa-specific privacy, quality, latency, tool-call correctness, or contractual guarantees. Re-evaluate live at decision time.

## Additional candidates for later stack-specific evaluation

- **GitHub Actions** (GitHub-owned, workflow files are repository configuration): natural place for CI after real build/test commands exist; hosted runner usage/quotas apply. Start with a minimal least-privilege workflow and protect `main`; do not add an empty workflow that reports meaningless green checks.
- **Gitleaks** ([gitleaks/gitleaks](https://github.com/gitleaks/gitleaks), MIT): secret scanning in local hooks/CI; useful once code and CI exist. False positives need allowlisting, and it does not replace GitHub secret protection or incident response.
- **OWASP ASVS / Top 10 and W3C WCAG guidance**: free standards/checklists for security and accessibility acceptance criteria. They are not automated assurance; apply checks once the product surface and data sensitivity are known.
- **Dependabot** (GitHub feature): dependency update and alerting fit a repository once manifests exist. Availability and controls depend on GitHub settings; no dependency manifests exist today.

No additional tool was installed: there is no stack or workflow against which to verify compatibility or value. This is an intentional, evidence-based deferral, not a claim that these tools were executed.

## Approved stack and version snapshot

Verified on 2026-12-10 from official release/support pages and the public npm registry:

- **Next.js:** npm `latest` returned `16.5.1` (stable tag; preview/RC/canary tags are separate). Next.js support policy lists `16.x` as Active LTS. The official installer requires Node.js >=20.9. Pin this version in the project and lockfile; do not use `@latest` in repeatable CI.
- **React / React DOM:** npm registry returned `19.3.1` for React. Scaffold and verify the matching React DOM peer before pinning.
- **Tailwind CSS:** npm registry returned `4.3.5`; use the v4 PostCSS/plugin setup generated by the current Next template, not stale v3 instructions.
- **Lucide React:** npm registry returned `1.89.0`; optional UI dependency, add only with the frontend scaffold.
- **Node.js:** host is `26.13.1`. Node's official release page lists 26 and 24 as LTS; choose Node 24 LTS for the project/CI until the new Node 26 LTS line has broader ecosystem verification. Next supports the minimum requirement on Node 24.
- **.NET:** official release metadata lists .NET 10 latest runtime `10.0.16`, SDK `10.0.405` (2026-12-08). .NET 10 is LTS to November 2028. The host originally had SDK 11.0.100 and runtime 10.0.15; SDK 10.0.405 is being installed from Microsoft's official WinGet package so the selected target can be built. Keep `global.json` on the verified SDK feature band and allow latest patch.
- **EF Core:** target stable LTS major 10, with latest 10.0.x patch resolved from NuGet at scaffold time. EF Core 10 requires the .NET 10 SDK/runtime.
- **Npgsql EF provider:** major 10.0 is available for EF Core 10; pin the latest stable compatible patch at package restore time and verify `dotnet restore`/migration generation.
- **PostgreSQL:** community latest major is 19 (released 2026-11-19), while 18 is mature and supported. Use PostgreSQL 18 for the first integration-tested baseline; pin the latest verified 18.x patch image for local development after checking the official release table. Reassess PG19 when the Npgsql provider explicitly supports it.

The exact dependencies are not all installed yet. Next/npm versions above are registry observations, not successful project builds. The scaffold commit must record versions from the lockfile/project files and the actual verification results.

## MCP and credential posture

- Existing Codex-integrated GitHub tools were used for read/write to this repository; the Git remote uses the machine's configured Git Credential Manager. No credential value was read or copied into Git.
- No MCP server configuration was committed. Repomix/Serena could expose local source; Playwright MCP could interact with browsers; GitHub MCP can perform account operations; Context7 transmits documentation queries. Configure only the capability needed, inspect available tools/scopes, and keep secrets outside tracked files.
- No hosted model key is configured and no alternative AI provider has received source code or product data in this setup.
