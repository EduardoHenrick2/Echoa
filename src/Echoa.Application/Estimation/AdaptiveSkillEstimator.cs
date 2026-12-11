using Echoa.Domain.Learning;

namespace Echoa.Application.Estimation;

public sealed record SkillEvidenceObservation(
    string ActivityCode,
    string ActivityVersion,
    LearningSkill Skill,
    int Difficulty,
    decimal Score,
    DateTimeOffset ObservedAt);

public sealed record SkillEstimateUpdate(decimal Value, decimal Confidence, int EvidenceCount);

/// <summary>
/// Provisional, deterministic estimate updater. It is a product baseline, not a calibrated language assessment.
/// Repeated evidence from the same activity version is correlated and contributes only its latest observation.
/// </summary>
public sealed class AdaptiveSkillEstimator
{
    public const string AlgorithmVersion = "adaptive-v1";
    public const int MinimumIndependentActivities = 3;
    private const decimal MaximumStep = 0.5m;
    private const double RecencyHalfLifeDays = 30d;

    public SkillEstimateUpdate? Update(
        LearningSkill skill,
        decimal? previousValue,
        IEnumerable<SkillEvidenceObservation> observations,
        DateTimeOffset now)
    {
        ArgumentNullException.ThrowIfNull(observations);
        if (previousValue is < 0m or > 10m) throw new ArgumentOutOfRangeException(nameof(previousValue));
        if (!Enum.IsDefined(skill)) throw new ArgumentOutOfRangeException(nameof(skill));

        var independent = observations
            .Where(item => item.Skill == skill)
            .GroupBy(item => (item.ActivityCode, item.ActivityVersion))
            .Select(group => group.OrderByDescending(item => item.ObservedAt).First())
            .ToArray();
        if (independent.Length < MinimumIndependentActivities) return null;

        var baseline = previousValue ?? 5m;
        var weightedTarget = 0d;
        var totalWeight = 0d;
        var recencyTotal = 0d;
        foreach (var evidence in independent)
        {
            if (string.IsNullOrWhiteSpace(evidence.ActivityCode)
                || string.IsNullOrWhiteSpace(evidence.ActivityVersion)
                || evidence.Difficulty is < 1 or > 5
                || evidence.Score is < 0m or > 1m)
                throw new ArgumentException("Evidence must have an activity identity, difficulty 1–5 and score 0–1.", nameof(observations));

            var ageDays = Math.Max(0d, (now.ToUniversalTime() - evidence.ObservedAt.ToUniversalTime()).TotalDays);
            var recencyWeight = Math.Pow(0.5d, ageDays / RecencyHalfLifeDays);
            var difficultyWeight = 0.75d + (evidence.Difficulty * 0.05d);
            var weight = recencyWeight * difficultyWeight;
            // Difficulty anchors the item on the 0–10 scale; the observed score adjusts the anchor by at most one point.
            // A correct easy item confirms the current floor without pulling a stronger estimate down.
            var rawTarget = Math.Clamp(evidence.Difficulty * 2m + ((evidence.Score - 0.5m) * 2m), 0m, 10m);
            var target = evidence.Score >= 0.75m
                ? Math.Max(baseline, rawTarget)
                : Math.Min(baseline, rawTarget);
            weightedTarget += (double)target * weight;
            totalWeight += weight;
            recencyTotal += recencyWeight;
        }

        var targetAverage = (decimal)(weightedTarget / totalWeight);
        var sampleConfidence = independent.Length / (double)(independent.Length + 4);
        var confidence = decimal.Round((decimal)(sampleConfidence * recencyTotal / independent.Length), 3, MidpointRounding.AwayFromZero);
        var delta = Math.Clamp((targetAverage - baseline) * 0.15m * confidence, -MaximumStep, MaximumStep);
        var value = Math.Clamp(decimal.Round(baseline + delta, 1, MidpointRounding.AwayFromZero), 0m, 10m);

        return new SkillEstimateUpdate(value, confidence, independent.Length);
    }
}
