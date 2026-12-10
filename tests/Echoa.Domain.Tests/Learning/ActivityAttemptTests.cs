using Echoa.Domain.Learning;

namespace Echoa.Domain.Tests.Learning;

public sealed class ActivityAttemptTests
{
    [Fact]
    public void Complete_RecordsBoundedScoreAndUtcCompletion()
    {
        var started = new DateTimeOffset(2026, 12, 10, 12, 0, 0, TimeSpan.FromHours(-3));
        var attempt = LearningActivityAttempt.Start(Guid.NewGuid(), "EN", "grammar-simple-past-01", "v1",
            LearningSkill.Grammar, 2, null, "test-attempt-1", started);

        attempt.Complete(1m, started.AddMinutes(2));

        Assert.Equal(ActivityAttemptStatus.Completed, attempt.Status);
        Assert.Equal(1m, attempt.Score);
        Assert.Equal(started.AddMinutes(2).ToUniversalTime(), attempt.CompletedAt);
    }

    [Fact]
    public void Evidence_RequiresCompletedAttemptAndCopiesAssessmentProvenance()
    {
        var attempt = LearningActivityAttempt.Start(Guid.NewGuid(), "en", "reading-park-01", "v1",
            LearningSkill.Reading, 1, null, "test-attempt-2", DateTimeOffset.UtcNow);
        Assert.Throws<InvalidOperationException>(() => LearningEvidence.FromCompletedAttempt(attempt, "test-v1"));

        attempt.Complete(0m, DateTimeOffset.UtcNow.AddSeconds(1));
        var evidence = LearningEvidence.FromCompletedAttempt(attempt, "test-v1");

        Assert.Equal(attempt.Id, evidence.AttemptId);
        Assert.Equal(LearningSkill.Reading, evidence.Skill);
        Assert.Equal(0m, evidence.Score);
        Assert.Equal("test-v1", evidence.ScoringVersion);
    }
}
