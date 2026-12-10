using Echoa.Domain.Learning;

namespace Echoa.Domain.Tests.Learning;

public sealed class DailyPlanItemTests
{
    [Fact]
    public void AvailableItem_CanStartAndCompleteOnce()
    {
        var item = DailyPlanItem.Create(
            Guid.NewGuid(), "en", new DateOnly(2026, 12, 10), 0,
            "Conversation", "Simple Past", 10, DailyPlanStatus.Available);
        var startedAt = new DateTimeOffset(2026, 12, 10, 15, 0, 0, TimeSpan.FromHours(-3));

        item.Start(startedAt);
        item.Complete(startedAt.AddMinutes(10));

        Assert.Equal(DailyPlanStatus.Completed, item.Status);
        Assert.Equal(startedAt.ToUniversalTime(), item.StartedAt);
        Assert.Equal(startedAt.AddMinutes(10).ToUniversalTime(), item.CompletedAt);
    }

    [Fact]
    public void PendingItem_CannotStart()
    {
        var item = DailyPlanItem.Create(
            Guid.NewGuid(), "en", new DateOnly(2026, 12, 10), 1,
            "Reading", "Comprehension", 15, DailyPlanStatus.Pending);

        Assert.Throws<InvalidOperationException>(() => item.Start(DateTimeOffset.UtcNow));
    }

    [Fact]
    public void Create_RejectsDurationOverFourHours()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => DailyPlanItem.Create(
            Guid.NewGuid(), "en", new DateOnly(2026, 12, 10), 0,
            "Reading", "Comprehension", 241, DailyPlanStatus.Available));
    }

    [Fact]
    public void Complete_PersistsCompletionTimeInUtc()
    {
        var item = DailyPlanItem.Create(Guid.NewGuid(), "en", new DateOnly(2026, 12, 10), 0,
            "Conversation", "Simple Past", 10, DailyPlanStatus.Available);
        var completedAt = new DateTimeOffset(2026, 12, 10, 15, 10, 0, TimeSpan.FromHours(-3));
        item.Start(completedAt.AddMinutes(-10));

        item.Complete(completedAt);

        Assert.Equal(DailyPlanStatus.Completed, item.Status);
        Assert.Equal(completedAt.ToUniversalTime(), item.CompletedAt);
    }
}
