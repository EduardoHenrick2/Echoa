# Data model and database operations

## Principles

- PostgreSQL is the source of truth for accounts, authored content, learner attempts, learning evidence and derived estimates.
- Use UUID primary keys for externally referenced records and UTC instants for events. Constrain state values, ownership and uniqueness in the database where practical.
- EF Core migrations are incremental and forward-reviewed. Do not edit, squash or drop migrations after they have been applied to a shared environment; no shared environment exists yet.
- Keep raw voice, full tutor transcripts, and unlicensed media out of the database by default. Store the minimum evidence required for learning and delete it by a defined retention policy.
- Separate authored definitions from learner-owned progress. Separate XP/game level from assessed proficiency.

## First vertical slice entities

1. **ApplicationUser / Profile** (ASP.NET Identity plus learner display/preferences; locale and target learning language).
2. **LearningGoal** (learner, language, target, cadence, active date range).
3. **ActivityDefinition** (language, skill, activity type, difficulty, authored version, availability).
4. **ActivityAttempt** (learner, definition version, state/timestamps, idempotency key, score/feedback summary).
5. **AnswerRecord** (attempt, item reference, response/result; store text only where needed and access-controlled).
6. **LearningEvidence** (learner, skill, source attempt, difficulty, correctness/quality, observed time, scoring version; append-only).
7. **SkillEstimate** (learner, language, skill, estimate value, confidence, independent evidence count, update time and algorithm version).
8. **ProficiencyEstimate** (separately assessed overall learner/language score, confidence and algorithm version; not the arithmetic mean of the six skill rows).
9. **VocabularyItem / ReviewSchedule** (learner, language, normalized term, source context/license, due time, recall grade, algorithm version).
10. **DailyPlanItem** (learner, language, study date, stable position, activity label/detail, bounded duration, pending/available/in-progress/completed state and timestamps). Current v1 uses the UTC calendar date; a learner timezone preference is still needed.

Later modules introduce MediaAsset/RightsGrant, TutorConversationSummary/AIUsage, Achievement/Award/XP ledger, IntegrationGrant/SyncAudit, and admin audit records only with concrete user flows. Do not create tables for all nouns in the prompt before their behavior and lifecycle are defined.

## Implemented foundation (2026-12-10)

- `EchoaDbContext` extends ASP.NET Identity with GUID keys and adds a `SkillEstimate` table.
- Skill estimates constrain values to 0–10 and confidence to 0–1, with one row per learner/language/skill/algorithm version.
- A separate `ProficiencyEstimate` table stores overall proficiency without averaging the six skill estimates.
- The initial migration includes Identity and skill estimates. Follow-up migrations add the demo marker, separate proficiency estimate, and learner-owned daily-plan items with a unique position per learner/date and a duration constraint. Domain transitions permit starting only an available item and completing only an in-progress item.
- The opt-in demo seed marks its learner and estimates explicitly as demonstration data.
- `activity_attempts`, `activity_answers`, and append-only `learning_evidence` persist text-activity lifecycle. Attempts bind learner, content code/version, skill, difficulty and idempotency key; the optional daily-plan relation enforces same-owner composite integrity. Only correctness/timestamp are stored for answers, never the raw submitted answer. A unique evidence row per attempt makes completion idempotent.
- `docker-compose.yml` pins PostgreSQL 18.7 to localhost and requires a local `.env` password. Compose configuration parses, but this host's Docker daemon did not respond, so fresh-database apply/upgrade and backup/restore have not been verified.

## Relationship sketch

```mermaid
erDiagram
  USER ||--o{ LEARNING_GOAL : sets
  USER ||--o{ ACTIVITY_ATTEMPT : completes
  ACTIVITY_DEFINITION ||--o{ ACTIVITY_ATTEMPT : instantiates
  ACTIVITY_ATTEMPT ||--o{ ANSWER_RECORD : contains
  ACTIVITY_ATTEMPT ||--o{ LEARNING_EVIDENCE : produces
  USER ||--o{ LEARNING_EVIDENCE : owns
  USER ||--o{ SKILL_ESTIMATE : has
  USER ||--o{ VOCABULARY_ITEM : learns
  VOCABULARY_ITEM ||--o{ REVIEW_SCHEDULE : schedules
```

## Integrity, indexing and migrations

- Every learner-owned row carries a user foreign key; application queries additionally enforce authorization by user ID.
- Unique constraints: normalized vocabulary term per learner/language; idempotency key within learner/operation; one current estimate per learner/language/skill/algorithm version.
- Index observed learning evidence by `(learner_id, language_code, skill, observed_at desc)`; attempts by `(learner_id, state, updated_at)`; review queue by `(learner_id, due_at)`; authored catalog by `(language_code, skill, availability, difficulty)`.
- Use restrictive foreign-key deletion for historical evidence. User erasure/export needs a documented anonymize/delete plan and legal retention decisions before launch.
- Migration checks must build a fresh database from zero and upgrade a disposable previous schema. Never run development migrations against production data.

## Backups and recovery

No production database or backup system has been provisioned. Before launch, decide RPO/RTO, retention, encryption, backup location, access ownership, and legal deletion treatment; automate backups and rehearse restore in an isolated environment. Do not claim recoverability until a restore has been demonstrated.
