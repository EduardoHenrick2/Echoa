using Echoa.Domain.Learning;

namespace Echoa.Domain.Tests.Learning;

public sealed class GamificationProgressTests
{
    [Fact]
    public void Streak_deduplicates_multiple_activities_per_day_and_includes_today()
    {
        var today = new DateOnly(2026, 12, 10);

        var streak = GamificationProgress.CurrentStreakDays(
            [today, today.AddDays(-1), today.AddDays(-1), today.AddDays(-2)], today);

        Assert.Equal(3, streak);
    }

    [Fact]
    public void Streak_is_preserved_through_the_day_after_last_activity()
    {
        var today = new DateOnly(2026, 12, 10);

        Assert.Equal(2, GamificationProgress.CurrentStreakDays(
            [today.AddDays(-1), today.AddDays(-2)], today));
    }

    [Fact]
    public void Streak_expires_after_a_missed_calendar_day_and_ignores_future_dates()
    {
        var today = new DateOnly(2026, 12, 10);

        Assert.Equal(0, GamificationProgress.CurrentStreakDays(
            [today.AddDays(-2), today.AddDays(1)], today));
    }

    [Theory]
    [InlineData(0, 0, 0, "")]
    [InlineData(1, 12, 1, "first-activity")]
    [InlineData(3, 100, 3, "first-activity,three-day-streak,hundred-xp")]
    public void Achievement_rules_return_earned_milestones(int activities, long xp, int streak, string expected)
    {
        var actual = AchievementCatalog.NewlyEarned(activities, xp, streak);

        Assert.Equal(expected.Length == 0 ? [] : expected.Split(','), actual);
    }

    [Fact]
    public void Achievement_award_rejects_unknown_codes()
    {
        Assert.Throws<ArgumentException>(() => AchievementAward.Create(Guid.NewGuid(), "invented", DateTimeOffset.UtcNow));
    }
}
