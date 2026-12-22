using Echoa.Domain.Learning;
using Echoa.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Echoa.Api;

/// <summary>Adds the XP entry and newly earned achievements for a completed attempt. The caller saves.</summary>
public static class ActivityRewards
{
    public static async Task<ExperienceLedgerEntry> GrantAsync(
        EchoaDbContext db, LearningActivityAttempt attempt, CancellationToken cancellationToken)
    {
        var xpAward = ExperienceLedgerEntry.ForCompletedAttempt(attempt);
        db.ExperienceLedger.Add(xpAward);
        var previousExperience = await db.ExperienceLedger.AsNoTracking()
            .Where(entry => entry.LearnerId == attempt.LearnerId)
            .Select(entry => new { entry.EarnedAt, entry.Points }).ToListAsync(cancellationToken);
        var streakDays = GamificationProgress.CurrentStreakDays(
            previousExperience.Select(entry => entry.EarnedAt).Append(xpAward.EarnedAt)
                .Select(timestamp => DateOnly.FromDateTime(timestamp.UtcDateTime)),
            DateOnly.FromDateTime(xpAward.EarnedAt.UtcDateTime));
        var currentXp = previousExperience.Sum(entry => (long)entry.Points);
        var completedActivities = previousExperience.Count + 1;
        var existingAchievementCodes = await db.AchievementAwards.AsNoTracking()
            .Where(award => award.LearnerId == attempt.LearnerId)
            .Select(award => award.AchievementCode).ToListAsync(cancellationToken);
        foreach (var code in AchievementCatalog.NewlyEarned(
            completedActivities, currentXp + xpAward.Points, streakDays).Except(existingAchievementCodes))
            db.AchievementAwards.Add(AchievementAward.Create(attempt.LearnerId, code, xpAward.EarnedAt));
        return xpAward;
    }
}
