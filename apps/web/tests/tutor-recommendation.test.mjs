import assert from "node:assert/strict";
import { test } from "node:test";
import { recommendTutorScenario } from "../src/lib/tutor-recommendation.ts";

const now = new Date("2026-12-11T12:00:00Z");
const evidence = (skill, correct, observedAt) => ({ skill, correct, observedAt });

test("recommends a matching grammar scenario after repeated recent misses", () => {
  const recommendation = recommendTutorScenario([
    evidence("Grammar", false, "2026-12-10T12:00:00Z"),
    evidence("Grammar", false, "2026-12-05T12:00:00Z"),
  ], now);

  assert.deepEqual(recommendation, {
    scenarioId: "yesterday-story",
    focusSkill: "Grammar",
    relatedResults: 2,
  });
});

test("does not recommend from a single miss or from correct results", () => {
  assert.equal(recommendTutorScenario([
    evidence("Vocabulary", false, "2026-12-10T12:00:00Z"),
  ], now), null);
  assert.equal(recommendTutorScenario([
    evidence("Vocabulary", false, "2026-12-10T12:00:00Z"),
    evidence("Vocabulary", true, "2026-12-09T12:00:00Z"),
  ], now), null);
});

test("ignores unsupported, malformed, future, and older than 30-day evidence", () => {
  assert.equal(recommendTutorScenario([
    evidence("Listening", false, "2026-12-10T12:00:00Z"),
    evidence("Writing", false, "not-a-date"),
    evidence("Grammar", false, "2026-12-12T12:00:00Z"),
    evidence("Grammar", false, "2026-11-10T11:59:59Z"),
  ], now), null);
});

test("uses the newest eligible evidence to break equal-count scenario ties", () => {
  const recommendation = recommendTutorScenario([
    evidence("Grammar", false, "2026-12-07T12:00:00Z"),
    evidence("Grammar", false, "2026-12-06T12:00:00Z"),
    evidence("Vocabulary", false, "2026-12-10T12:00:00Z"),
    evidence("Vocabulary", false, "2026-12-08T12:00:00Z"),
  ], now);

  assert.equal(recommendation?.scenarioId, "cafe-order");
  assert.equal(recommendation?.focusSkill, "Vocabulary");
});
