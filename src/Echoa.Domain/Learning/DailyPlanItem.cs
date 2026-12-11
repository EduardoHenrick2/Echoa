namespace Echoa.Domain.Learning;

public sealed class DailyPlanItem
{
    private DailyPlanItem() { }

    public Guid Id { get; private set; }
    public Guid LearnerId { get; private set; }
    public string LanguageCode { get; private set; } = "en";
    public DateOnly PlanDate { get; private set; }
    public int Position { get; private set; }
    public string Title { get; private set; } = string.Empty;
    public string Detail { get; private set; } = string.Empty;
    public string? ActivityCode { get; private set; }
    public int DurationMinutes { get; private set; }
    public DailyPlanStatus Status { get; private set; }
    public DateTimeOffset? StartedAt { get; private set; }
    public DateTimeOffset? CompletedAt { get; private set; }

    public static DailyPlanItem Create(
        Guid learnerId,
        string languageCode,
        DateOnly planDate,
        int position,
        string title,
        string detail,
        int durationMinutes,
        DailyPlanStatus status,
        string? activityCode = null)
    {
        if (learnerId == Guid.Empty) throw new ArgumentException("Learner ID is required.", nameof(learnerId));
        if (string.IsNullOrWhiteSpace(languageCode) || languageCode.Length is < 2 or > 16)
            throw new ArgumentException("Language code must be 2–16 characters.", nameof(languageCode));
        if (position < 0) throw new ArgumentOutOfRangeException(nameof(position));
        if (string.IsNullOrWhiteSpace(title) || title.Length > 100)
            throw new ArgumentException("Title is required and limited to 100 characters.", nameof(title));
        if (string.IsNullOrWhiteSpace(detail) || detail.Length > 160)
            throw new ArgumentException("Detail is required and limited to 160 characters.", nameof(detail));
        if (durationMinutes is < 1 or > 240) throw new ArgumentOutOfRangeException(nameof(durationMinutes));
        if (activityCode?.Length > 80) throw new ArgumentOutOfRangeException(nameof(activityCode));
        if (!Enum.IsDefined(status)) throw new ArgumentOutOfRangeException(nameof(status));

        return new DailyPlanItem
        {
            Id = Guid.NewGuid(),
            LearnerId = learnerId,
            LanguageCode = languageCode.Trim().ToLowerInvariant(),
            PlanDate = planDate,
            Position = position,
            Title = title.Trim(),
            Detail = detail.Trim(),
            ActivityCode = string.IsNullOrWhiteSpace(activityCode) ? null : activityCode.Trim().ToLowerInvariant(),
            DurationMinutes = durationMinutes,
            Status = status
        };
    }

    public void MakeAvailable()
    {
        if (Status != DailyPlanStatus.Pending || ActivityCode is null)
            throw new InvalidOperationException("Only a pending item linked to an activity can become available.");

        Status = DailyPlanStatus.Available;
    }

    public void Start(DateTimeOffset now)
    {
        if (Status != DailyPlanStatus.Available)
            throw new InvalidOperationException("Only an available activity can be started.");

        Status = DailyPlanStatus.InProgress;
        StartedAt = now.ToUniversalTime();
    }

    public void Complete(DateTimeOffset now)
    {
        if (Status != DailyPlanStatus.InProgress)
            throw new InvalidOperationException("Only an in-progress activity can be completed.");

        Status = DailyPlanStatus.Completed;
        CompletedAt = now.ToUniversalTime();
    }
}
