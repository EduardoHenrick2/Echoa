namespace Echoa.Domain.Learning;

/// <summary>Append-only game reward. XP is engagement feedback, not a language proficiency score.</summary>
public sealed class ExperienceLedgerEntry
{
    public const string RuleVersion = "activity-completion-v1";

    private ExperienceLedgerEntry() { }

    public Guid Id { get; private set; }
    public Guid LearnerId { get; private set; }
    public Guid AttemptId { get; private set; }
    public int Points { get; private set; }
    public string Rule { get; private set; } = RuleVersion;
    public DateTimeOffset EarnedAt { get; private set; }

    public static ExperienceLedgerEntry ForCompletedAttempt(LearningActivityAttempt attempt)
    {
        ArgumentNullException.ThrowIfNull(attempt);
        if (attempt.Status != ActivityAttemptStatus.Completed || attempt.Score is null || attempt.CompletedAt is null)
            throw new InvalidOperationException("XP requires a completed, scored attempt.");

        // Participation earns a base reward; correctness and difficulty add a bounded bonus.
        var points = 5 + (int)Math.Round(attempt.Score.Value * 10m, MidpointRounding.AwayFromZero) + attempt.Difficulty;
        return new ExperienceLedgerEntry
        {
            Id = Guid.NewGuid(), LearnerId = attempt.LearnerId, AttemptId = attempt.Id,
            Points = points, EarnedAt = attempt.CompletedAt.Value, Rule = RuleVersion
        };
    }

    public static int LevelForTotalXp(long totalXp) => totalXp < 0
        ? throw new ArgumentOutOfRangeException(nameof(totalXp))
        : checked((int)(totalXp / 100) + 1);
}
