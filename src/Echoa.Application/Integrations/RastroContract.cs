using System.Globalization;
using Echoa.Domain.Learning;

namespace Echoa.Application.Integrations;

/// <summary>Version 1 of the learner snapshot accepted by Rastro de Carreira (POST /api/integracoes/echoa).</summary>
public sealed record RastroPayload(
    int Version, RastroProgress Progress, IReadOnlyList<RastroSession> Sessions, IReadOnlyList<RastroCard> Cards);
public sealed record RastroProgress(
    string Language, DateTimeOffset AsOf, RastroEstimate? Overall, IReadOnlyList<RastroSkill> Skills,
    long TotalXp, int GameLevel, int StreakDays, int CompletedActivities, IReadOnlyList<RastroAchievement> Achievements);
public sealed record RastroEstimate(decimal? Value, decimal? Confidence);
public sealed record RastroSkill(string Skill, decimal? Value, decimal? Confidence, int EvidenceCount);
public sealed record RastroAchievement(string Code, string Name, DateTimeOffset EarnedAt);
public sealed record RastroSession(
    Guid Id, string Type, string Language, int DurationSeconds, int? Score, string Topic, DateTimeOffset OccurredAt);
public sealed record RastroCard(string Term, string Definition, string Language);

/// <summary>Converts Echoa values into the units and names Rastro stores. Limits mirror its validation.</summary>
public static class RastroContract
{
    public const int Version = 1;
    public const int MaxSessions = 100;
    public const int MaxCards = 200;
    public const int MaxDurationSeconds = 1800;
    private const int MaxTopicLength = 200;
    private const int MaxActivityCodeLength = 80;
    private const string SongPrefix = "youtube:";

    /// <summary>Returns null for a learning language Rastro does not receive from Echoa.</summary>
    public static string? Language(string languageCode) =>
        languageCode.Equals("en", StringComparison.OrdinalIgnoreCase) ? "en-US" : null;

    public static string SessionType(LearningSkill skill) => skill switch
    {
        LearningSkill.Listening => "listening_exercise",
        LearningSkill.Speaking => "speaking_practice",
        _ => "lesson"
    };

    /// <summary>0–1 becomes 0–100. An unscored practice stays null: zero would read as a failed activity.</summary>
    public static int? Score(decimal? score) =>
        score is null ? null : (int)Math.Round(score.Value * 100m, MidpointRounding.AwayFromZero);

    public static int DurationSeconds(DateTimeOffset startedAt, DateTimeOffset completedAt) =>
        (int)Math.Clamp((completedAt - startedAt).TotalSeconds, 0, MaxDurationSeconds);

    /// <summary>Songs are not in the lesson catalog, so the attempt code carries artist and title (never lyrics).</summary>
    public static string SongActivityCode(string artist, string title) =>
        Truncate($"{SongPrefix}{Clean(artist)} – {Clean(title)}", MaxActivityCodeLength);

    public static string Topic(string activityCode, string? catalogTitle)
    {
        if (catalogTitle is not null) return Truncate(catalogTitle, MaxTopicLength);
        return activityCode.StartsWith(SongPrefix, StringComparison.Ordinal)
            ? Truncate("Música: " + CultureInfo.InvariantCulture.TextInfo.ToTitleCase(activityCode[SongPrefix.Length..]), MaxTopicLength)
            : Truncate(activityCode, MaxTopicLength);
    }

    private static string Clean(string value) =>
        string.Concat(value.Trim().Where(character => !char.IsControl(character)));

    private static string Truncate(string value, int maximum)
    {
        if (value.Length <= maximum) return value;
        // Never split a surrogate pair: half of one is not valid text for PostgreSQL or JSON.
        var length = char.IsHighSurrogate(value[maximum - 1]) ? maximum - 1 : maximum;
        return value[..length].TrimEnd();
    }
}
