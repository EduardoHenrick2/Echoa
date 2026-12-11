namespace Echoa.Domain.Learning;

public sealed class SkillEstimate
{
    private SkillEstimate() { }

    public Guid Id { get; private set; }
    public Guid LearnerId { get; private set; }
    public string LanguageCode { get; private set; } = "en";
    public LearningSkill Skill { get; private set; }
    public decimal Value { get; private set; }
    public decimal Confidence { get; private set; }
    public int EvidenceCount { get; private set; }
    public string AlgorithmVersion { get; private set; } = "v1";
    public DateTimeOffset UpdatedAt { get; private set; }

    public static SkillEstimate Create(
        Guid learnerId,
        string languageCode,
        LearningSkill skill,
        decimal value,
        decimal confidence,
        string algorithmVersion,
        DateTimeOffset updatedAt,
        int evidenceCount = 0)
    {
        if (learnerId == Guid.Empty) throw new ArgumentException("Learner ID is required.", nameof(learnerId));
        if (string.IsNullOrWhiteSpace(languageCode) || languageCode.Length is < 2 or > 16)
            throw new ArgumentException("Language code must be 2–16 characters.", nameof(languageCode));
        if (!Enum.IsDefined(skill)) throw new ArgumentOutOfRangeException(nameof(skill));
        if (value is < 0m or > 10m) throw new ArgumentOutOfRangeException(nameof(value), "Estimate must be between 0 and 10.");
        if (confidence is < 0m or > 1m) throw new ArgumentOutOfRangeException(nameof(confidence), "Confidence must be between 0 and 1.");
        if (evidenceCount < 0) throw new ArgumentOutOfRangeException(nameof(evidenceCount));
        if (string.IsNullOrWhiteSpace(algorithmVersion) || algorithmVersion.Length > 32)
            throw new ArgumentException("Algorithm version is required and limited to 32 characters.", nameof(algorithmVersion));

        return new SkillEstimate
        {
            Id = Guid.NewGuid(),
            LearnerId = learnerId,
            LanguageCode = languageCode.Trim().ToLowerInvariant(),
            Skill = skill,
            Value = value,
            Confidence = confidence,
            EvidenceCount = evidenceCount,
            AlgorithmVersion = algorithmVersion.Trim(),
            UpdatedAt = updatedAt.ToUniversalTime()
        };
    }

    public void ApplyEvidenceUpdate(decimal value, decimal confidence, int evidenceCount, string algorithmVersion, DateTimeOffset updatedAt)
    {
        if (value is < 0m or > 10m) throw new ArgumentOutOfRangeException(nameof(value));
        if (confidence is < 0m or > 1m) throw new ArgumentOutOfRangeException(nameof(confidence));
        if (evidenceCount < 0) throw new ArgumentOutOfRangeException(nameof(evidenceCount));
        if (string.IsNullOrWhiteSpace(algorithmVersion) || algorithmVersion.Length > 32)
            throw new ArgumentException("Algorithm version is required and limited to 32 characters.", nameof(algorithmVersion));

        Value = value;
        Confidence = confidence;
        EvidenceCount = evidenceCount;
        AlgorithmVersion = algorithmVersion.Trim();
        UpdatedAt = updatedAt.ToUniversalTime();
    }
}
