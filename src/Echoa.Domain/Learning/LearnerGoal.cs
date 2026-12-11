namespace Echoa.Domain.Learning;

/// <summary>A learner-selected weekly practice goal, separate from assessed proficiency.</summary>
public sealed class LearnerGoal
{
    private LearnerGoal() { }

    public Guid Id { get; private set; }
    public Guid LearnerId { get; private set; }
    public int DailyMinutesTarget { get; private set; }
    public int WeeklyActiveDaysTarget { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    public static LearnerGoal Create(Guid learnerId, int dailyMinutesTarget, int weeklyActiveDaysTarget, DateTimeOffset updatedAt)
    {
        if (learnerId == Guid.Empty) throw new ArgumentException("Learner ID is required.", nameof(learnerId));
        ValidateTargets(dailyMinutesTarget, weeklyActiveDaysTarget);
        return new LearnerGoal
        {
            Id = Guid.NewGuid(), LearnerId = learnerId,
            DailyMinutesTarget = dailyMinutesTarget, WeeklyActiveDaysTarget = weeklyActiveDaysTarget,
            UpdatedAt = updatedAt.ToUniversalTime()
        };
    }

    public void Update(int dailyMinutesTarget, int weeklyActiveDaysTarget, DateTimeOffset updatedAt)
    {
        ValidateTargets(dailyMinutesTarget, weeklyActiveDaysTarget);
        DailyMinutesTarget = dailyMinutesTarget;
        WeeklyActiveDaysTarget = weeklyActiveDaysTarget;
        UpdatedAt = updatedAt.ToUniversalTime();
    }

    private static void ValidateTargets(int dailyMinutesTarget, int weeklyActiveDaysTarget)
    {
        if (dailyMinutesTarget is < 5 or > 240 || dailyMinutesTarget % 5 != 0)
            throw new ArgumentOutOfRangeException(nameof(dailyMinutesTarget), "Daily target must be 5–240 minutes in 5-minute increments.");
        if (weeklyActiveDaysTarget is < 1 or > 7)
            throw new ArgumentOutOfRangeException(nameof(weeklyActiveDaysTarget), "Weekly active-day target must be 1–7.");
    }
}
