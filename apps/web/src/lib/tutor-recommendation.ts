export type TutorRecentEvidence = {
  skill: string;
  correct: boolean;
  observedAt: string;
};

export type TutorRecommendation = {
  scenarioId: "cafe-order" | "yesterday-story";
  focusSkill: "Grammar" | "Writing" | "Vocabulary";
  relatedResults: number;
};

const scenarioBySkill: Partial<Record<TutorRecommendation["focusSkill"], TutorRecommendation["scenarioId"]>> = {
  Grammar: "yesterday-story",
  Writing: "yesterday-story",
  Vocabulary: "cafe-order",
};
const recentWindowMs = 30 * 24 * 60 * 60 * 1000;
const minimumRelatedResults = 2;

export function recommendTutorScenario(
  evidence: readonly TutorRecentEvidence[],
  now: Date = new Date(),
): TutorRecommendation | null {
  const bySkill = new Map<TutorRecommendation["focusSkill"], {
    count: number;
    latestAt: number;
  }>();

  for (const item of evidence) {
    if (item.correct) continue;
    const focusSkill = item.skill as TutorRecommendation["focusSkill"];
    const scenarioId = scenarioBySkill[focusSkill];
    const observedAt = Date.parse(item.observedAt);
    const age = now.getTime() - observedAt;
    if (!scenarioId || !Number.isFinite(observedAt) || age < 0 || age > recentWindowMs) continue;

    const current = bySkill.get(focusSkill);
    if (current) {
      current.count += 1;
      current.latestAt = Math.max(current.latestAt, observedAt);
    } else {
      bySkill.set(focusSkill, {
        count: 1,
        latestAt: observedAt,
      });
    }
  }

  return [...bySkill.entries()]
    .filter(([, summary]) => summary.count >= minimumRelatedResults)
    .sort((left, right) => right[1].count - left[1].count || right[1].latestAt - left[1].latestAt)
    .map(([focusSkill, summary]) => ({
      scenarioId: scenarioBySkill[focusSkill]!,
      focusSkill,
      relatedResults: summary.count,
    }))[0] ?? null;
}
