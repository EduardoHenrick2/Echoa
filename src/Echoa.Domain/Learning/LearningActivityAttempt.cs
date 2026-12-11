namespace Echoa.Domain.Learning;

public sealed class LearningActivityAttempt
{
    private LearningActivityAttempt() { }

    public Guid Id { get; private set; }
    public Guid LearnerId { get; private set; }
    public string LanguageCode { get; private set; } = "en";
    public string ActivityCode { get; private set; } = string.Empty;
    public string ActivityVersion { get; private set; } = string.Empty;
    public LearningSkill Skill { get; private set; }
    public int Difficulty { get; private set; }
    public Guid? DailyPlanItemId { get; private set; }
    public string IdempotencyKey { get; private set; } = string.Empty;
    public ActivityAttemptStatus Status { get; private set; }
    public decimal? Score { get; private set; }
    public DateTimeOffset StartedAt { get; private set; }
    public DateTimeOffset? CompletedAt { get; private set; }

    public static LearningActivityAttempt Start(
        Guid learnerId, string languageCode, string activityCode, string activityVersion,
        LearningSkill skill, int difficulty, Guid? dailyPlanItemId, string idempotencyKey, DateTimeOffset startedAt)
    {
        if (learnerId == Guid.Empty) throw new ArgumentException("Learner ID is required.", nameof(learnerId));
        if (string.IsNullOrWhiteSpace(languageCode) || languageCode.Length > 16)
            throw new ArgumentException("Language code is required.", nameof(languageCode));
        if (string.IsNullOrWhiteSpace(activityCode) || activityCode.Length > 80)
            throw new ArgumentException("Activity code is required.", nameof(activityCode));
        if (string.IsNullOrWhiteSpace(activityVersion) || activityVersion.Length > 32)
            throw new ArgumentException("Activity version is required.", nameof(activityVersion));
        if (!Enum.IsDefined(skill)) throw new ArgumentOutOfRangeException(nameof(skill));
        if (difficulty is < 1 or > 5) throw new ArgumentOutOfRangeException(nameof(difficulty));
        if (string.IsNullOrWhiteSpace(idempotencyKey) || idempotencyKey.Length > 100)
            throw new ArgumentException("Idempotency key is required and limited to 100 characters.", nameof(idempotencyKey));

        return new LearningActivityAttempt
        {
            Id = Guid.NewGuid(), LearnerId = learnerId,
            LanguageCode = languageCode.Trim().ToLowerInvariant(),
            ActivityCode = activityCode.Trim().ToLowerInvariant(), ActivityVersion = activityVersion.Trim(),
            Skill = skill, Difficulty = difficulty, DailyPlanItemId = dailyPlanItemId,
            IdempotencyKey = idempotencyKey, Status = ActivityAttemptStatus.InProgress,
            StartedAt = startedAt.ToUniversalTime()
        };
    }

    public void Complete(decimal score, DateTimeOffset completedAt)
    {
        if (score is < 0m or > 1m) throw new ArgumentOutOfRangeException(nameof(score));
        CompleteCore(score, completedAt);
    }

    public void CompletePractice(DateTimeOffset completedAt) => CompleteCore(null, completedAt);

    private void CompleteCore(decimal? score, DateTimeOffset completedAt)
    {
        if (Status != ActivityAttemptStatus.InProgress)
            throw new InvalidOperationException("Only an in-progress attempt can be completed.");
        var utc = completedAt.ToUniversalTime();
        if (utc < StartedAt) throw new ArgumentOutOfRangeException(nameof(completedAt));
        Status = ActivityAttemptStatus.Completed;
        Score = score;
        CompletedAt = utc;
    }
}
