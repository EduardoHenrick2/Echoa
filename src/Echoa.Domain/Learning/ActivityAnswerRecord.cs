namespace Echoa.Domain.Learning;

/// <summary>Stores only the scored outcome; raw learner response text is not persisted.</summary>
public sealed class ActivityAnswerRecord
{
    private ActivityAnswerRecord() { }

    public Guid Id { get; private set; }
    public Guid AttemptId { get; private set; }
    public Guid LearnerId { get; private set; }
    public bool IsCorrect { get; private set; }
    public DateTimeOffset AnsweredAt { get; private set; }

    public static ActivityAnswerRecord Create(
        LearningActivityAttempt attempt, bool isCorrect, DateTimeOffset answeredAt)
    {
        ArgumentNullException.ThrowIfNull(attempt);
        if (attempt.Status != ActivityAttemptStatus.InProgress)
            throw new InvalidOperationException("Answers can only be submitted to an active attempt.");
        var utc = answeredAt.ToUniversalTime();
        if (utc < attempt.StartedAt) throw new ArgumentOutOfRangeException(nameof(answeredAt));
        return new ActivityAnswerRecord
        {
            Id = Guid.NewGuid(), AttemptId = attempt.Id, LearnerId = attempt.LearnerId,
            IsCorrect = isCorrect, AnsweredAt = utc
        };
    }
}
