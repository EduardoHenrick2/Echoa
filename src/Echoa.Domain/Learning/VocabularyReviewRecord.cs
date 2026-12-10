namespace Echoa.Domain.Learning;

public sealed class VocabularyReviewRecord
{
    private VocabularyReviewRecord() { }

    public Guid Id { get; private set; }
    public Guid LearnerId { get; private set; }
    public Guid CardId { get; private set; }
    public string IdempotencyKey { get; private set; } = string.Empty;
    public int Grade { get; private set; }
    public int IntervalDays { get; private set; }
    public DateOnly DueDate { get; private set; }
    public DateTimeOffset ReviewedAt { get; private set; }

    public static VocabularyReviewRecord Create(
        Guid learnerId, VocabularyReviewCard card, string idempotencyKey, int grade)
    {
        if (learnerId == Guid.Empty) throw new ArgumentException("Learner ID is required.", nameof(learnerId));
        ArgumentNullException.ThrowIfNull(card);
        if (card.LearnerId != learnerId) throw new ArgumentException("The card belongs to another learner.", nameof(card));
        if (string.IsNullOrWhiteSpace(idempotencyKey) || idempotencyKey.Length > 100)
            throw new ArgumentException("Idempotency key is required and limited to 100 characters.", nameof(idempotencyKey));
        if (grade is < 0 or > 5) throw new ArgumentOutOfRangeException(nameof(grade));
        if (card.LastReviewedAt is null) throw new InvalidOperationException("Review the card before recording its result.");

        return new VocabularyReviewRecord
        {
            Id = Guid.NewGuid(), LearnerId = learnerId, CardId = card.Id,
            IdempotencyKey = idempotencyKey, Grade = grade, IntervalDays = card.IntervalDays,
            DueDate = card.DueDate, ReviewedAt = card.LastReviewedAt.Value
        };
    }
}
