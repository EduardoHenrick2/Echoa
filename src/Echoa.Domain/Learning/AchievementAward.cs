namespace Echoa.Domain.Learning;

/// <summary>Append-only, user-scoped award with uniqueness enforced by the persistence model.</summary>
public sealed class AchievementAward
{
    private AchievementAward() { }

    public Guid Id { get; private set; }
    public Guid LearnerId { get; private set; }
    public string AchievementCode { get; private set; } = string.Empty;
    public DateTimeOffset EarnedAt { get; private set; }

    public static AchievementAward Create(Guid learnerId, string achievementCode, DateTimeOffset earnedAt)
    {
        if (learnerId == Guid.Empty) throw new ArgumentException("Learner ID is required.", nameof(learnerId));
        if (!AchievementCatalog.All.Any(item => item.Code == achievementCode))
            throw new ArgumentException("Unknown achievement code.", nameof(achievementCode));
        return new AchievementAward
        {
            Id = Guid.NewGuid(), LearnerId = learnerId, AchievementCode = achievementCode,
            EarnedAt = earnedAt.ToUniversalTime()
        };
    }
}
