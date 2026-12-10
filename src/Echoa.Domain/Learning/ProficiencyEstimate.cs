namespace Echoa.Domain.Learning;

/// <summary>A separately assessed overall proficiency score, not an average of skill estimates.</summary>
public sealed class ProficiencyEstimate
{
    private ProficiencyEstimate() { }

    public Guid Id { get; private set; }
    public Guid LearnerId { get; private set; }
    public string LanguageCode { get; private set; } = "en";
    public decimal Value { get; private set; }
    public decimal Confidence { get; private set; }
    public string AlgorithmVersion { get; private set; } = "v1";
    public DateTimeOffset UpdatedAt { get; private set; }

    public static ProficiencyEstimate Create(
        Guid learnerId,
        string languageCode,
        decimal value,
        decimal confidence,
        string algorithmVersion,
        DateTimeOffset updatedAt)
    {
        if (learnerId == Guid.Empty) throw new ArgumentException("Learner ID is required.", nameof(learnerId));
        if (string.IsNullOrWhiteSpace(languageCode) || languageCode.Length is < 2 or > 16)
            throw new ArgumentException("Language code must be 2–16 characters.", nameof(languageCode));
        if (value is < 0m or > 10m) throw new ArgumentOutOfRangeException(nameof(value), "Estimate must be between 0 and 10.");
        if (confidence is < 0m or > 1m) throw new ArgumentOutOfRangeException(nameof(confidence), "Confidence must be between 0 and 1.");
        if (string.IsNullOrWhiteSpace(algorithmVersion) || algorithmVersion.Length > 32)
            throw new ArgumentException("Algorithm version is required and limited to 32 characters.", nameof(algorithmVersion));

        return new ProficiencyEstimate
        {
            Id = Guid.NewGuid(),
            LearnerId = learnerId,
            LanguageCode = languageCode.Trim().ToLowerInvariant(),
            Value = value,
            Confidence = confidence,
            AlgorithmVersion = algorithmVersion.Trim(),
            UpdatedAt = updatedAt.ToUniversalTime()
        };
    }
}
