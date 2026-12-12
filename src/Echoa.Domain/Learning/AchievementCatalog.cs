namespace Echoa.Domain.Learning;

public sealed record AchievementDefinition(string Code, string Name, string Description);

public static class AchievementCatalog
{
    public static IReadOnlyList<AchievementDefinition> All { get; } =
    [
        new("first-activity", "Primeiro passo", "Conclua sua primeira atividade de inglês."),
        new("ten-activities", "Dez etapas", "Conclua 10 atividades de inglês."),
        new("three-day-streak", "Ritmo constante", "Pratique em três dias consecutivos."),
        new("seven-day-streak", "Semana de prática", "Pratique em sete dias consecutivos."),
        new("hundred-xp", "Em evolução", "Acumule 100 pontos de experiência."),
        new("five-hundred-xp", "Jornada em curso", "Acumule 500 pontos de experiência.")
    ];

    public static IReadOnlyList<string> NewlyEarned(int completedActivities, long totalXp, int streakDays) =>
        All.Where(definition => definition.Code switch
        {
            "first-activity" => completedActivities >= 1,
            "ten-activities" => completedActivities >= 10,
            "three-day-streak" => streakDays >= 3,
            "seven-day-streak" => streakDays >= 7,
            "hundred-xp" => totalXp >= 100,
            "five-hundred-xp" => totalXp >= 500,
            _ => false
        }).Select(definition => definition.Code).ToArray();
}
