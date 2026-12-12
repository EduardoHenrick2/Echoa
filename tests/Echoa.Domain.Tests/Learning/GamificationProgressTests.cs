using Echoa.Domain.Learning;

namespace Echoa.Domain.Tests.Learning;

public sealed class GamificationProgressTests
{
    [Fact]
    public void Learner_goal_accepts_valid_targets_and_updates_timestamp_in_utc()
    {
        var goal = LearnerGoal.Create(Guid.NewGuid(), 30, 4,
            new DateTimeOffset(2026, 12, 10, 12, 0, 0, TimeSpan.FromHours(-3)));

        Assert.Equal(0, goal.UpdatedAt.Offset.TotalMinutes);
        goal.Update(45, 5, DateTimeOffset.UtcNow);
        Assert.Equal(45, goal.DailyMinutesTarget);
        Assert.Equal(5, goal.WeeklyActiveDaysTarget);
    }

    [Theory]
    [InlineData(4, 4)]
    [InlineData(241, 4)]
    [InlineData(7, 4)]
    [InlineData(30, 0)]
    [InlineData(30, 8)]
    public void Learner_goal_rejects_targets_outside_supported_ranges(int minutes, int days)
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => LearnerGoal.Create(Guid.NewGuid(), minutes, days, DateTimeOffset.UtcNow));
    }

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
    [InlineData(9, 99, 2, "first-activity")]
    [InlineData(10, 99, 2, "first-activity,ten-activities")]
    [InlineData(2, 100, 2, "first-activity,hundred-xp")]
    [InlineData(2, 499, 6, "first-activity,three-day-streak,hundred-xp")]
    [InlineData(2, 500, 7, "first-activity,three-day-streak,seven-day-streak,hundred-xp,five-hundred-xp")]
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
