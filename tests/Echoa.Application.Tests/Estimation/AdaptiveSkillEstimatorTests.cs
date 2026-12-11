using Echoa.Application.Estimation;
using Echoa.Domain.Learning;

namespace Echoa.Application.Tests.Estimation;

public sealed class AdaptiveSkillEstimatorTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 10, 12, 0, 0, TimeSpan.Zero);
    private readonly AdaptiveSkillEstimator _estimator = new();

    [Fact]
    public void Update_DoesNotChangeEstimateForCompletionWithoutScoredEvidence()
    {
        var update = _estimator.Update(LearningSkill.Grammar, 5m, [], Now);

        Assert.Null(update);
    }

    [Fact]
    public void Update_RequiresThreeIndependentActivityVersions()
    {
        var evidence = new[]
        {
            Observation("grammar-1", "v1", 2, 1m),
            Observation("grammar-2", "v1", 2, 1m),
            Observation("grammar-2", "v1", 2, 0m)
        };

        Assert.Null(_estimator.Update(LearningSkill.Grammar, 5m, evidence, Now));
    }

    [Fact]
    public void Update_DeduplicatesRepeatedActivityAndAppliesSmallBoundedEvidenceChange()
    {
        var evidence = new[]
        {
            Observation("grammar-1", "v1", 2, 1m),
            Observation("grammar-1", "v1", 2, 0m), // only the latest observation for this item is independent
            Observation("grammar-2", "v1", 3, 1m),
            Observation("grammar-3", "v1", 4, 1m)
        };

        var update = _estimator.Update(LearningSkill.Grammar, 5m, evidence, Now);

        Assert.NotNull(update);
        Assert.Equal(3, update.EvidenceCount);
        Assert.InRange(update.Value, 5m, 5.5m);
        Assert.InRange(update.Confidence, 0m, 1m);
    }

    [Fact]
    public void Update_ClampsEstimatesToScaleAndReducesConfidenceForOldEvidence()
    {
        var recent = Enumerable.Range(1, 3).Select(index => Observation($"hard-{index}", "v1", 5, 1m)
            with { Skill = LearningSkill.Reading }).ToArray();
        var old = recent.Select(item => item with { ObservedAt = Now.AddDays(-180) }).ToArray();

        var recentUpdate = _estimator.Update(LearningSkill.Reading, 9.9m, recent, Now)!;
        var oldUpdate = _estimator.Update(LearningSkill.Reading, 9.9m, old, Now)!;

        Assert.InRange(recentUpdate.Value, 0m, 10m);
        Assert.True(oldUpdate.Confidence < recentUpdate.Confidence);
    }

    [Fact]
    public void Update_EasyCorrectEvidenceDoesNotLowerAnEstimate()
    {
        var evidence = Enumerable.Range(1, 3).Select(index => Observation($"easy-{index}", "v1", 1, 1m)
            with { Skill = LearningSkill.Reading }).ToArray();

        var update = _estimator.Update(LearningSkill.Reading, 7m, evidence, Now);

        Assert.NotNull(update);
        Assert.Equal(7m, update.Value);
    }

    [Fact]
    public void Update_IgnoresEvidenceForOtherSkills()
    {
        var evidence = Enumerable.Range(1, 3)
            .Select(index => Observation($"reading-{index}", "v1", 3, 1m)).ToArray();

        Assert.Null(_estimator.Update(LearningSkill.Listening, 5m, evidence, Now));
    }

    private static SkillEvidenceObservation Observation(string code, string version, int difficulty, decimal score) =>
        new(code, version, LearningSkill.Grammar, difficulty, score, Now);
}
