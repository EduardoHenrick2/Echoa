# AI, speech and adaptive-learning system

## Product invariants

- The six learning skills share evidence, but each estimate remains separately interpretable.
- XP and game level are engagement mechanics; they never count as proof of language proficiency.
- Completing an activity alone does not raise proficiency. The adaptive engine consumes scored evidence with skill, difficulty, quality, retention/recall, date and algorithm version.
- CEFR is a separate approximate classification with confidence and assessment provenance, not a conversion from the decimal product meter.
- Recommendations should cite evidence from the learner's actual history or be clearly labeled as a general fallback.

## Proficiency estimate design

Use a 0–10 internal estimate per learner/language/skill, accompanied by confidence and an algorithm version. The provisional `adaptive-v1` updater requires at least three distinct activity-code/version observations for one skill. It retains the latest observation per activity version, weights difficulty and a 30-day recency half-life, raises only when correct evidence challenges above the current estimate, and lowers only when incorrect evidence falls below it. Confidence reflects independent evidence count and recency; each update is capped at 0.5 points and rounded to a tenth. Completion alone contributes zero, and the separate overall proficiency estimate is not changed. These are deterministic engineering heuristics, not calibrated psychometrics or a CEFR assessment.

Current provisional update, covered by synthetic-history unit tests and a PostgreSQL-backed API integration test:

```text
target = clamp(2 × difficulty + 2 × (score - 0.5), 0, 10)
target = max(estimate, target) for correct evidence; min(estimate, target) otherwise
weight = (0.75 + 0.05 × difficulty) × 0.5^(age_days / 30)
confidence = independent_count / (independent_count + 4) × mean_recency
delta = clamp((weighted_target - estimate) × 0.15 × confidence, -0.5, +0.5)
new_estimate = clamp(estimate + delta, 0, 10)
```

The tutor offers an optional scenario suggestion and fixed-response personalization, both off by default. After explicit opt-in, a client-side selector reads the signed-in learner's recent progress and may suggest an existing scenario. While the option remains enabled, each reply request asks the API to derive a bounded summary from that learner's own records: eligible provisional skill focus, saved goals, repeatedly recalled vocabulary count, and up to 24 recent miss signals in the last 90 days. Miss signals are deduplicated by `(ActivityCode, ActivityVersion, Skill)` before the 24-item limit, so repeated attempts of one activity version and skill count once. The current local provider receives only this summary, never answer/history text, vocabulary terms, message text or identity details. The consent control remains available during a scenario, applies per reply, and is cleared when the learner resets the conversation. The tutor stores no conversation, alters no scores or proficiency, and calls no external model. The deterministic safety and scope redirects recognize a tested set of phrases for private-data disclosure, instruction extraction, harmful requests and unrelated advice. The expanded regression cases exercise common prompt-extraction, credential, harmful-instruction and account-intrusion phrasings, and confirm safety replies neither echo input nor append learner progress context, including in active scenarios. This pattern matcher is a bounded demo safeguard, not semantic moderation or protection for a future generative provider. If progress cannot be loaded or evidence is insufficient, generic scenarios and replies remain available.

Persistence stores the independent evidence count, confidence, update time and algorithm version. Continue validating thresholds and synthetic histories; add calibrated quality/difficulty evidence before presenting this as an assessment. Do not claim CEFR alignment without expert-reviewed anchors and validation data.

## Spaced repetition

Start with an explicit, deterministic SM-2-style review scheduler as a baseline, not as a scientifically established best schedule for every learner. Store recall grade (0–5), repetition count, ease factor, interval, due timestamp and algorithm version. Grades below 3 reset the interval; successful recall expands it with an ease-factor floor; review times are UTC and UI localizes them. Cap extreme intervals and test failure, lapse, timezone and duplicate-submit cases. Reassess against learning data only with an approved data/consent plan.

## Provider ports

Keep `TutorTextProvider`, `SpeechRecognitionProvider`, and `SpeechSynthesisProvider` separate. Provider adapters return typed results, bounded errors, latency and cost metadata; domain use cases decide what evidence to store. Default development uses deterministic fake/local providers with synthetic fixtures. The `/tutor` page defaults to generic local replies. Learner context is queried only after explicit per-request opt-in and includes only the authenticated learner's provisional skill focus, up to 24 distinct recent wrong-activity versions, saved goals and a bounded vocabulary recall count. Never pass full answer text, messages, vocabulary terms or identity details to a provider. The consent control remains available during progress loading and a scenario; it is disabled while a reply is being submitted. Turning it off cancels a pending progress lookup and omits context from the next request; resetting the scenario clears the opt-in. The current in-process tutor stores no chat history, does not echo learner text, returns `private, no-store` responses and calls no external model. No API key or external provider is configured.

Before connecting a hosted provider, compare accent quality, latency, context limits, tool/structured-output reliability, price, retention/training terms, processing region, DPA, incident handling, rate limits, and outage behavior. Review LGPD lawful basis, child/teen audience, privacy notices, and international transfer mechanisms before transmitting personal or voice data.

## Privacy and retention

- Do not identify a person by voice. Pronunciation evaluation needs a task result, not a voice identity template.
- Do not retain raw audio by default. Process temporarily; persist only the minimum approved score/feedback evidence. If retention is later required, define purpose, legal basis, access, deletion/export, retention and consent before enabling it.
- Do not put raw audio, full transcripts, answer text, private learner history or secrets in logs, traces, model prompts or test snapshots.
- Keep user-controlled data export/deletion and provider deletion propagation as explicit acceptance criteria.
- Do not use copyrighted/unlicensed lyrics in model prompts. A provider policy forbidding training does not by itself mean zero retention.

## Evaluation and safety

Use promptfoo only after a tutor workflow and synthetic golden set exist. Evaluate factual correctness, pedagogical usefulness, correction quality, reading-level adaptation, refusal for unsafe or off-topic requests, privacy leakage, prompt injection, and cost/latency budgets. Keep deterministic domain scoring outside model judgment when possible. Shadow model changes against synthetic cases before release and have a human review the rubric.

## Current authorization gates

Target age/minor policy, lawful basis and notices, audio retention, AI vendor, geographic processing, model/data terms, cost budget, and permitted song/text content are unresolved. The real tutor/speech/media provider must remain disabled until those gates are documented and authorized.
