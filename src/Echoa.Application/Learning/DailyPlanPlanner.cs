using Echoa.Domain.Learning;

namespace Echoa.Application.Learning;

public sealed record DailyPlanSuggestion(string Title, string Detail, int DurationMinutes, string ActivityCode, LearningSkill Skill);

/// <summary>Builds a balanced daily plan, prioritizing the weakest supported skill estimate.</summary>
public sealed class DailyPlanPlanner
{
    private static readonly DailyPlanSuggestion[] Activities =
    [
        new("Escuta", "Compreensão oral", 10, "listening-coffee-01", LearningSkill.Listening),
        new("Vocabulário", "Palavras de viagem", 10, "vocabulary-journey-01", LearningSkill.Vocabulary),
        new("Gramática", "Passado simples", 15, "grammar-simple-past-01", LearningSkill.Grammar),
        new("Leitura", "Compreensão de texto", 15, "reading-park-01", LearningSkill.Reading),
        new("Escrita", "Uma frase sobre ontem", 10, "writing-yesterday-01", LearningSkill.Writing)
    ];

    public IReadOnlyList<DailyPlanSuggestion> Create(IEnumerable<SkillEstimate> estimates)
    {
        ArgumentNullException.ThrowIfNull(estimates);
        var supportedSkills = Activities.Select(activity => activity.Skill).ToHashSet();
        var weakestSkill = estimates.Where(estimate => supportedSkills.Contains(estimate.Skill))
            .OrderBy(estimate => estimate.Value)
            .ThenBy(estimate => estimate.Skill)
            .Select(estimate => (LearningSkill?)estimate.Skill)
            .FirstOrDefault();

        return Activities
            .OrderBy(activity => activity.Skill == weakestSkill ? 0 : 1)
            .ThenBy(activity => Array.IndexOf(Activities, activity))
            .ToArray();
    }
}
