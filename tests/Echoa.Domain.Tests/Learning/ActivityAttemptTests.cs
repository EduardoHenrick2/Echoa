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
    public void CompletePractice_RecordsParticipationWithoutAnAssessmentScore()
    {
        var started = DateTimeOffset.UtcNow;
        var attempt = LearningActivityAttempt.Start(Guid.NewGuid(), "en", "speaking-repeat-01", "v1",
            LearningSkill.Speaking, 1, null, "speaking-practice-1", started);

        attempt.CompletePractice(started.AddMinutes(1));

        Assert.Equal(ActivityAttemptStatus.Completed, attempt.Status);
        Assert.Null(attempt.Score);
        Assert.Throws<InvalidOperationException>(() => LearningEvidence.FromCompletedAttempt(attempt, "test-v1"));
        Assert.Equal(6, ExperienceLedgerEntry.ForCompletedAttempt(attempt).Points);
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

    [Theory]
    [InlineData(0, 1, 6)]
    [InlineData(1, 5, 20)]
    public void Completed_attempt_awards_bounded_game_xp(decimal score, int difficulty, int expectedXp)
    {
        var startedAt = DateTimeOffset.UtcNow;
        var attempt = LearningActivityAttempt.Start(Guid.NewGuid(), "en", "reading-test", "v1",
            LearningSkill.Reading, difficulty, null, Guid.NewGuid().ToString("N"), startedAt);
        attempt.Complete(score, startedAt.AddMinutes(2));

        var award = ExperienceLedgerEntry.ForCompletedAttempt(attempt);

        Assert.Equal(expectedXp, award.Points);
        Assert.Equal(score, attempt.Score);
    }

    [Theory]
    [InlineData(0, 1)]
    [InlineData(99, 1)]
    [InlineData(100, 2)]
    [InlineData(3420, 35)]
    public void Game_level_is_derived_from_total_xp(long totalXp, int expectedLevel) =>
        Assert.Equal(expectedLevel, ExperienceLedgerEntry.LevelForTotalXp(totalXp));
}
