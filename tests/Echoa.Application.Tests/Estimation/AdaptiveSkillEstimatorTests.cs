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
    public void Update_UsesNewestObservationForAnActivityVersionAndDoesNotInflateConfidenceFromRepeats()
    {
        var independent = new[]
        {
            Observation("reading-1", "v1", 1, 1m),
            Observation("reading-2", "v1", 1, 1m),
            Observation("reading-3", "v1", 1, 1m)
        };
        var repeated = independent.Concat(Enumerable.Range(1, 20).Select(index =>
            Observation("reading-1", "v1", 1, 0m) with { ObservedAt = Now.AddDays(-index) })).ToArray();
        var repeatWithNewestFailure = repeated.Append(
            Observation("reading-1", "v1", 1, 0m) with { ObservedAt = Now.AddHours(1) }).ToArray();

        var evaluationNow = Now.AddHours(2);
        var clean = _estimator.Update(LearningSkill.Grammar, 5m, independent, evaluationNow)!;
        var manyOldRepeats = _estimator.Update(LearningSkill.Grammar, 5m, repeated, evaluationNow)!;
        var newestFailure = _estimator.Update(LearningSkill.Grammar, 5m, repeatWithNewestFailure, evaluationNow)!;

        Assert.Equal(3, manyOldRepeats.EvidenceCount);
        Assert.Equal(clean.Confidence, manyOldRepeats.Confidence);
        Assert.Equal(3, newestFailure.EvidenceCount);
        Assert.True(newestFailure.Value < clean.Value);
    }

    [Fact]
    public void Update_OlderEvidenceMovesAnEstimateLessThanRecentEvidence()
    {
        var recent = Enumerable.Range(1, 3)
            .Select(index => Observation($"hard-{index}", "v1", 5, 1m)).ToArray();
        var old = recent.Select(item => item with { ObservedAt = Now.AddDays(-180) }).ToArray();

        var recentUpdate = _estimator.Update(LearningSkill.Grammar, 5m, recent, Now)!;
        var oldUpdate = _estimator.Update(LearningSkill.Grammar, 5m, old, Now)!;

        Assert.True(oldUpdate.Value < recentUpdate.Value);
        Assert.True(oldUpdate.Confidence < recentUpdate.Confidence);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(10)]
    public void Update_BoundsLargeContradictoryHistoriesToTheEstimateScale(int baselineValue)
    {
        var baseline = (decimal)baselineValue;
        var evidence = Enumerable.Range(1, 100).Select(index => Observation(
            $"mixed-{index}", "v1", index % 2 == 0 ? 1 : 5, index % 2 == 0 ? 1m : 0m)).ToArray();

        var update = _estimator.Update(LearningSkill.Grammar, baseline, evidence, Now)!;

        Assert.InRange(update.Value, 0m, 10m);
        Assert.InRange(Math.Abs(update.Value - baseline), 0m, 0.5m);
        Assert.InRange(update.Confidence, 0m, 1m);
    }

    [Fact]
    public void Update_ARepeatedSingleActivityNeverMeetsIndependentEvidenceThreshold()
    {
        var evidence = Enumerable.Range(1, 100)
            .Select(index => Observation("reading-one", "v1", 4, index % 2 == 0 ? 1m : 0m)
                with { ObservedAt = Now.AddMinutes(index) }).ToArray();

        Assert.Null(_estimator.Update(LearningSkill.Grammar, 5m, evidence, Now));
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
