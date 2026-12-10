namespace Echoa.Domain.Learning;

/// <summary>A learner-owned vocabulary card scheduled with a deterministic SM-2-inspired interval.</summary>
public sealed class VocabularyReviewCard
{
    private const int MaximumIntervalDays = 3650;
    private VocabularyReviewCard() { }

    public Guid Id { get; private set; }
    public Guid LearnerId { get; private set; }
    public string LanguageCode { get; private set; } = "en";
    public string Term { get; private set; } = string.Empty;
    public string NormalizedTerm { get; private set; } = string.Empty;
    public string Meaning { get; private set; } = string.Empty;
    public int IntervalDays { get; private set; }
    public decimal EaseFactor { get; private set; }
    public int RepetitionCount { get; private set; }
    public int Revision { get; private set; }
    public DateOnly DueDate { get; private set; }
    public DateTimeOffset? LastReviewedAt { get; private set; }

    public static VocabularyReviewCard Create(
        Guid learnerId, string languageCode, string term, string meaning, DateOnly today)
    {
        if (learnerId == Guid.Empty) throw new ArgumentException("Learner ID is required.", nameof(learnerId));
        if (string.IsNullOrWhiteSpace(languageCode) || languageCode.Length is < 2 or > 16)
            throw new ArgumentException("Language code must be 2–16 characters.", nameof(languageCode));
        if (string.IsNullOrWhiteSpace(term) || term.Trim().Length > 120)
            throw new ArgumentException("Term is required and limited to 120 characters.", nameof(term));
        if (string.IsNullOrWhiteSpace(meaning) || meaning.Trim().Length > 240)
            throw new ArgumentException("Meaning is required and limited to 240 characters.", nameof(meaning));

        return new VocabularyReviewCard
        {
            Id = Guid.NewGuid(), LearnerId = learnerId,
            LanguageCode = languageCode.Trim().ToLowerInvariant(),
            Term = term.Trim(), NormalizedTerm = term.Trim().ToUpperInvariant(), Meaning = meaning.Trim(), DueDate = today,
            IntervalDays = 0, EaseFactor = 2.5m, RepetitionCount = 0
        };
    }

    /// <param name="grade">Recall quality from 0 (no recall) through 5 (perfect recall).</param>
    public void Review(int grade, DateTimeOffset reviewedAt)
    {
        if (grade is < 0 or > 5) throw new ArgumentOutOfRangeException(nameof(grade));
        var reviewedUtc = reviewedAt.ToUniversalTime();
        var today = DateOnly.FromDateTime(reviewedUtc.UtcDateTime);
        if (DueDate > today)
            throw new InvalidOperationException("A vocabulary card cannot be reviewed before its due date.");
        if (LastReviewedAt is not null && reviewedUtc <= LastReviewedAt)
            throw new InvalidOperationException("A review must be later than the previous review.");

        if (grade < 3)
        {
            RepetitionCount = 0;
            IntervalDays = 1;
        }
        else
        {
            IntervalDays = RepetitionCount switch
            {
                0 => 1,
                1 => 6,
                _ => Math.Min(MaximumIntervalDays,
                    Math.Max(1, (int)Math.Round(IntervalDays * (double)EaseFactor, MidpointRounding.AwayFromZero)))
            };
            RepetitionCount++;
        }

        var qualityGap = 5 - grade;
        var easeAdjustment = 0.1m - qualityGap * (0.08m + qualityGap * 0.02m);
        EaseFactor = Math.Max(1.3m, EaseFactor + easeAdjustment);
        DueDate = today.AddDays(IntervalDays);
        LastReviewedAt = reviewedUtc;
        Revision = checked(Revision + 1);
    }
}
