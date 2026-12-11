namespace Echoa.Domain.Learning;

/// <summary>UTC calendar-day rules for the current activity streak.</summary>
public static class GamificationProgress
{
    public static int CurrentStreakDays(IEnumerable<DateOnly> activityDays, DateOnly today)
    {
        ArgumentNullException.ThrowIfNull(activityDays);
        var activeDays = activityDays.Where(day => day <= today).ToHashSet();
        var cursor = activeDays.Contains(today) ? today : today.AddDays(-1);
        if (!activeDays.Contains(cursor)) return 0;

        var streak = 0;
        while (activeDays.Remove(cursor))
        {
            streak++;
            cursor = cursor.AddDays(-1);
        }
        return streak;
    }
}
