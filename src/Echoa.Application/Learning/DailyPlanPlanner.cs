using Echoa.Application.Activities;
using Echoa.Domain.Learning;

namespace Echoa.Application.Learning;

public sealed record DailyPlanSuggestion(string Title, string Detail, int DurationMinutes, string ActivityCode, LearningSkill Skill);
public sealed record CompletedPlanActivity(string Code, string Version, DateTimeOffset CompletedAt);

/// <summary>Builds a balanced daily plan around the learner's evidence and study time.</summary>
public sealed class DailyPlanPlanner(LearningActivityCatalog catalog)
{
    private const int MinimumMinutesForSpeaking = 60;
    private static readonly (LearningSkill Skill, string Title, int Minutes)[] SkillSlots =
    [
        (LearningSkill.Listening, "Escuta", 10),
        (LearningSkill.Vocabulary, "Vocabulário", 10),
        (LearningSkill.Grammar, "Gramática", 15),
        (LearningSkill.Reading, "Leitura", 15),
        (LearningSkill.Writing, "Escrita", 10)
    ];

    public IReadOnlyList<DailyPlanSuggestion> Create(string languageCode, IEnumerable<SkillEstimate> estimates,
        IEnumerable<CompletedPlanActivity> completedActivities, int dailyMinutesTarget = 60)
    {
        ArgumentNullException.ThrowIfNull(estimates);
        ArgumentNullException.ThrowIfNull(completedActivities);
        if (dailyMinutesTarget is < 5 or > 240)
            throw new ArgumentOutOfRangeException(nameof(dailyMinutesTarget), "Daily target must be between 5 and 240 minutes.");

        var completedAt = completedActivities.GroupBy(activity => (activity.Code, activity.Version))
            .ToDictionary(group => group.Key, group => (DateTimeOffset?)group.Max(activity => activity.CompletedAt));
        var choices = catalog.GetPublished(languageCode)
            .Where(activity => activity.PlanDetail is not null)
            .Select(activity => new { Activity = activity, LastCompleted = completedAt.GetValueOrDefault((activity.Code, activity.Version)) })
            .ToArray();
        var choicesBySkill = choices.Where(choice => !choice.Activity.PracticeOnly)
            .ToLookup(choice => choice.Activity.Skill);
        var weakestSkill = estimates
            .Where(estimate => choicesBySkill.Contains(estimate.Skill))
            .GroupBy(estimate => estimate.Skill)
            .Select(group => group.OrderByDescending(estimate => estimate.UpdatedAt)
                .ThenBy(estimate => estimate.AlgorithmVersion, StringComparer.Ordinal).First())
            .OrderBy(estimate => estimate.Value)
            .ThenBy(estimate => estimate.Skill)
            .Select(estimate => (LearningSkill?)estimate.Skill)
            .FirstOrDefault();

        var ordered = SkillSlots.Where(slot => choicesBySkill.Contains(slot.Skill))
            .Select(slot => new
            {
                Slot = slot,
                Choice = choicesBySkill[slot.Skill].OrderBy(choice => choice.LastCompleted)
                    .ThenBy(choice => choice.Activity.Difficulty).First(),
                CompletedCount = choicesBySkill[slot.Skill].Count(choice => choice.LastCompleted.HasValue)
            })
            .OrderBy(item => item.Choice.LastCompleted.HasValue)
            .ThenBy(item => item.Slot.Skill == weakestSkill ? 0 : 1)
            .ThenBy(item => item.CompletedCount)
            .Select(item => new DailyPlanSuggestion(item.Slot.Title, item.Choice.Activity.PlanDetail!,
                item.Slot.Minutes, item.Choice.Activity.Code, item.Slot.Skill))
            .ToArray();
        if (ordered.Length == 0) return [];

        var activityCount = Math.Min(ordered.Length, (dailyMinutesTarget + 11) / 12);
        var selected = ordered.Take(activityCount).ToList();
        if (dailyMinutesTarget >= MinimumMinutesForSpeaking)
        {
            var speaking = choices.Where(choice => choice.Activity.PracticeOnly && choice.Activity.Skill == LearningSkill.Speaking)
                .OrderBy(choice => choice.LastCompleted)
                .ThenBy(choice => choice.Activity.Difficulty)
                .FirstOrDefault();
            if (speaking is not null)
                selected.Add(new DailyPlanSuggestion("Prática de fala", speaking.Activity.PlanDetail!, 10,
                    speaking.Activity.Code, LearningSkill.Speaking));
        }
        var weightTotal = selected.Sum(activity => activity.DurationMinutes);
        var allocations = selected.Select((activity, index) => new
        {
            Index = index,
            Minutes = dailyMinutesTarget * activity.DurationMinutes / weightTotal,
            Remainder = dailyMinutesTarget * activity.DurationMinutes % weightTotal
        }).ToArray();
        var extraMinutes = dailyMinutesTarget - allocations.Sum(item => item.Minutes);
        var extraIndices = allocations.OrderByDescending(item => item.Remainder).ThenBy(item => item.Index)
            .Take(extraMinutes).Select(item => item.Index).ToHashSet();

        return selected.Select((activity, index) => activity with
        {
            DurationMinutes = allocations[index].Minutes + (extraIndices.Contains(index) ? 1 : 0)
        }).ToArray();
    }
}
