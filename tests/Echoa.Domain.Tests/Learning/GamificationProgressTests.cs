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
}
