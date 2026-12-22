# Rastro read-only integration contract proposal

**Status:** superseded on 2026-12-22 by the owner-only progress push recorded in [DECISIONS.md](../DECISIONS.md). Original status: proposal only. No endpoint, credential, client registration, consent flow, publisher, or background sync is implemented.

## Purpose and boundary

Define a narrow, versioned way for an explicitly authorized learner to share an Echoa summary with Rastro. Echoa remains authoritative for learning records, scoring, evidence aggregation, proficiency estimation, and achievement rules. Rastro may display approved data; it must not recalculate or write Echoa learning state.

The proposed direction is an authenticated, on-demand `GET`, illustratively `GET /api/v1/integrations/rastro/learner-summary`. This is not a current route. No write methods or background synchronization are in scope.

## Existing data inventory

| Area | Existing source | Safe representation | Limits |
| --- | --- | --- | --- |
| Language | Learner's configured learning language | Language code | Interface language is outside the initial scope. |
| Competencies | `/api/v1/progress` and Dashboard projection | Per-skill estimate, confidence, evidence count, update time | Provisional 0–10 estimate, not CEFR or a standardized test. Missing is null, not zero. |
| Overall proficiency | Dashboard projection backed by `ProficiencyEstimate` | Separate value, confidence, update time, if specifically approved | Distinct estimate, not an average of skills or a certified level. |
| Progress | Eight-week weekly scored-evidence counts and bounded recent evidence | Weekly aggregate counts | History can be capped. Counts are not time spent. |
| Consistency | Dashboard streak | Only with a separate scope and precise label | Derived from XP ledger activity days; a game mechanic, not proof of learning. |
| Milestones | `/api/v1/achievements` catalog and awards | Earned achievement code/name and timestamp | Pending awards excluded by default. XP and level are engagement feedback. |
| Study hours | No measured-duration field in the inspected evidence contract | Not available | Planned duration and completion are not actual time. Omit; do not estimate. |
| Last assessment | Per-skill estimate timestamps and separate overall estimate timestamp | Individual update timestamps with neutral labels | No single standardized assessment date exists. Do not synthesize one from recent evidence. |
| Identity | Authenticated learner context | Opaque integration subject, after approval | Never expose email, display name, internal learner ID, or attempt ID by default. |

The current API requires first-party authorization. Its cookie/session model is not an approved Rastro client authentication scheme. Architecture documentation lists Rastro authentication as unresolved.

## Proposed v1 projection (illustrative only)

```json
{
  "contractVersion": "1",
  "subject": "opaque-consented-subject-id",
  "language": "en",
  "asOf": "2026-12-11T00:00:00Z",
  "proficiency": {
    "value": 5.1,
    "confidence": 0.72,
    "updatedAt": "2026-12-10T12:00:00Z",
    "scale": { "min": 0, "max": 10, "calibration": "provisional" }
  },
  "skills": [
    { "skill": "Listening", "value": 6.4, "confidence": 0.68, "evidenceCount": 8,
      "updatedAt": "2026-12-09T12:00:00Z" }
  ],
  "weeklyActivity": [
    { "weekStart": "2026-12-07", "scoredEvidenceCount": 3 }
  ],
  "achievements": [
    { "code": "three-day-streak", "name": "Ritmo constante", "earnedAt": "2026-12-08T12:00:00Z" }
  ]
}
```

This example is not a shipped API schema. Exact fields, serialization, skill identifiers, date semantics, and even whether aggregate activity is in scope require review. Null estimates remain null or are omitted consistently. `asOf` is projection generation time, not an assessment date. Recent evidence, answers, raw attempts, activity IDs, AI conversations, audio, email, display name, XP, and game level are excluded by default.

## Consent and identity

Sharing is opt-in and disabled by default. Before any read succeeds, Echoa must record active authorization naming Rastro, purpose, selected data categories, grant time, expiry/review date, and revocation state. Consent must be revocable in Echoa, and expired or revoked grants immediately block future reads. Bind authorization to the authenticated learner and Rastro client. Do not infer it from account creation or general terms acceptance.

Use a non-reversible opaque subject mapping, stored server-side and scoped to this integration. Do not use email as a key or expose the internal learner GUID. Do not put learner identifiers or consent details in URLs or logs. Minor/guardian consent, legal basis, retention, deletion at Rastro, and cross-region transfers remain product/privacy gates.

## Authentication, caching, synchronization

Choose a client authentication method before implementation. It must identify Rastro, support credential rotation/revocation, enforce least privilege, and not forward the learner's browser session. Enforce learner ownership and consent on every request.

Start with on-demand reads only; do not add webhooks, scheduled exports, queues, or a synchronization database. Return explicit version and `asOf`. Shared proxies must not cache personal projections. Any private cache must be short-lived, consent-aware, and unreachable after revocation. Rate limit the integration and emit privacy-safe audit events without payloads or raw learner identifiers.

## Versioning and errors

Keep `/api/v1` additive for compatible optional fields. A semantic change to scoring, identity, consent, or units requires a new contract version and migration review. Consumers ignore unknown optional fields. Never silently change units or convert missing data into a score.

The eventual endpoint should use sanitized errors with stable categories for unauthenticated client, missing/expired/revoked consent, insufficient scope, and unavailable projection. Errors must not disclose whether an unrelated learner account exists.

## Gates before implementation

1. Product/privacy approval of purpose, scope, retention, deletion, minors/guardians, and Rastro obligations.
2. Consent UI and durable scoped consent record with timestamps, expiry, and immediate revocation.
3. Opaque subject mapping and approved client authentication/credential lifecycle.
4. Reviewed schema and confirmation that each field preserves source meaning.
5. Synthetic contract tests for denial/revocation, learner isolation, scope, no PII/raw answers, versioning, cache headers, and safe logs.
6. Security review and documented export/deletion behavior across both systems.

Use synthetic data and an isolated test environment only. Do not use live learner records or a production Rastro account for contract tests.
