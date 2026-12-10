namespace Echoa.Domain.Learning;

/// <summary>Append-only scored evidence; completion alone is not a proficiency update.</summary>
public sealed class LearningEvidence
{
    private LearningEvidence() { }

    public Guid Id { get; private set; }
    public Guid LearnerId { get; private set; }
    public Guid AttemptId { get; private set; }
    public string LanguageCode { get; private set; } = "en";
    public LearningSkill Skill { get; private set; }
    public int Difficulty { get; private set; }
    public decimal Score { get; private set; }
    public string ScoringVersion { get; private set; } = string.Empty;
    public DateTimeOffset ObservedAt { get; private set; }

    public static LearningEvidence FromCompletedAttempt(
        LearningActivityAttempt attempt, string scoringVersion)
    {
        ArgumentNullException.ThrowIfNull(attempt);
        if (attempt.Status != ActivityAttemptStatus.Completed || attempt.Score is null || attempt.CompletedAt is null)
            throw new InvalidOperationException("Evidence requires a completed, scored attempt.");
        if (string.IsNullOrWhiteSpace(scoringVersion) || scoringVersion.Length > 32)
            throw new ArgumentException("Scoring version is required.", nameof(scoringVersion));
        return new LearningEvidence
        {
            Id = Guid.NewGuid(), LearnerId = attempt.LearnerId, AttemptId = attempt.Id,
            LanguageCode = attempt.LanguageCode, Skill = attempt.Skill, Difficulty = attempt.Difficulty,
            Score = attempt.Score.Value, ScoringVersion = scoringVersion,
            ObservedAt = attempt.CompletedAt.Value
        };
    }
}
