# AI, speech and adaptive-learning system

## Product invariants

- The six learning skills share evidence, but each estimate remains separately interpretable.
- XP and game level are engagement mechanics; they never count as proof of language proficiency.
- Completing an activity alone does not raise proficiency. The adaptive engine consumes scored evidence with skill, difficulty, quality, retention/recall, date and algorithm version.
- CEFR is a separate approximate classification with confidence and assessment provenance, not a conversion from the decimal product meter.
- Recommendations should cite evidence from the learner's actual history or be clearly labeled as a general fallback.

## Proficiency estimate design

Use a 0–10 internal latent estimate per learner/language/skill, accompanied by uncertainty and an algorithm version. A displayed tenth changes only after sufficient new evidence and a bounded, confidence-weighted update; raw activity completion contributes zero by itself. Evidence weight depends on calibrated difficulty, correctness/quality, response type, recency and retained retrieval where available. Repeated nearly identical items are correlated evidence and must be down-weighted.

Candidate update, to validate against synthetic learner histories before product use:

```text
target = calibrated_score(evidence, difficulty, skill, activity_type)
weight = quality × difficulty_confidence × independence × recency
delta = clamp((target - estimate) × learning_rate × weight, -max_step, +max_step)
new_estimate = clamp(estimate + delta, 0, 10)
```

Store `evidence_count`, uncertainty/confidence, source window and algorithm version with snapshots. Do not claim calibrated CEFR alignment without expert-reviewed anchors and validation data. Thresholds, learning rate and display precision are product/assessment decisions and must be empirically validated before live scoring.

## Spaced repetition

Start with an explicit, deterministic SM-2-style review scheduler as a baseline, not as a scientifically established best schedule for every learner. Store recall grade (0–5), repetition count, ease factor, interval, due timestamp and algorithm version. Grades below 3 reset the interval; successful recall expands it with an ease-factor floor; review times are UTC and UI localizes them. Cap extreme intervals and test failure, lapse, timezone and duplicate-submit cases. Reassess against learning data only with an approved data/consent plan.

## Provider ports

Keep `TutorTextProvider`, `SpeechRecognitionProvider`, and `SpeechSynthesisProvider` separate. Provider adapters return typed results, bounded errors, latency and cost metadata; domain use cases decide what evidence to store. Default development uses deterministic fake/local providers with synthetic fixtures. A deterministic, in-process tutor demo is available at `/tutor`; it receives only the current bounded message, never stores chat history, does not echo learner text, and does not call an external model. No API key or external provider is configured.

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
