namespace Echoa.Domain.Learning;

public sealed record AchievementDefinition(string Code, string Name, string Description);

public static class AchievementCatalog
{
    public static IReadOnlyList<AchievementDefinition> All { get; } =
    [
        new("first-activity", "Primeiro passo", "Conclua sua primeira atividade avaliada."),
        new("three-day-streak", "Ritmo constante", "Pratique em três dias consecutivos."),
        new("hundred-xp", "Em evolução", "Acumule 100 pontos de experiência.")
    ];

    public static IReadOnlyList<string> NewlyEarned(int completedActivities, long totalXp, int streakDays) =>
        All.Where(definition => definition.Code switch
        {
            "first-activity" => completedActivities >= 1,
            "three-day-streak" => streakDays >= 3,
            "hundred-xp" => totalXp >= 100,
            _ => false
        }).Select(definition => definition.Code).ToArray();
}
