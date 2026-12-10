using Echoa.Domain.Learning;

namespace Echoa.Domain.Tests.Learning;

public sealed class VocabularyReviewCardTests
{
    private static readonly DateOnly Today = new(2026, 12, 10);

    [Fact]
    public void Create_NormalizesLanguageAndMakesCardDueImmediately()
    {
        var card = VocabularyReviewCard.Create(Guid.NewGuid(), " EN ", "  journey ", "  jornada ", Today);

        Assert.Equal("en", card.LanguageCode);
        Assert.Equal("journey", card.Term);
        Assert.Equal("jornada", card.Meaning);
        Assert.Equal(Today, card.DueDate);
        Assert.Equal(2.5m, card.EaseFactor);
    }

    [Fact]
    public void Review_UsesOneAndSixDayIntervalsBeforeEaseGrowth()
    {
        var card = VocabularyReviewCard.Create(Guid.NewGuid(), "en", "journey", "jornada", Today);

        card.Review(5, At(10));
        Assert.Equal(1, card.IntervalDays);
        Assert.Equal(1, card.RepetitionCount);
        Assert.Equal(1, card.Revision);
        Assert.Equal(new DateOnly(2026, 12, 11), card.DueDate);

        card.Review(5, At(11));
        Assert.Equal(6, card.IntervalDays);
        Assert.Equal(2, card.RepetitionCount);
        Assert.Equal(2, card.Revision);
        Assert.Equal(new DateOnly(2026, 12, 17), card.DueDate);

        card.Review(5, At(17));
        Assert.Equal(16, card.IntervalDays);
        Assert.Equal(new DateOnly(2027, 1, 2), card.DueDate);
    }

    [Fact]
    public void Review_FailedRecallResetsRepetitionsAndClampsEase()
    {
        var card = VocabularyReviewCard.Create(Guid.NewGuid(), "en", "journey", "jornada", Today);

        card.Review(0, At(10));

        Assert.Equal(1, card.IntervalDays);
        Assert.Equal(0, card.RepetitionCount);
        Assert.Equal(1.7m, card.EaseFactor);
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(6)]
    public void Review_RejectsGradeOutsideScale(int grade)
    {
        var card = VocabularyReviewCard.Create(Guid.NewGuid(), "en", "journey", "jornada", Today);

        Assert.Throws<ArgumentOutOfRangeException>(() => card.Review(grade, At(10)));
    }

    [Fact]
    public void Review_RejectsReviewBeforeDueDate()
    {
        var card = VocabularyReviewCard.Create(Guid.NewGuid(), "en", "journey", "jornada", Today);
        card.Review(5, At(10));

        Assert.Throws<InvalidOperationException>(() => card.Review(5, At(10).AddHours(1)));
    }

    private static DateTimeOffset At(int day) => new(2026, 12, day, 12, 0, 0, TimeSpan.Zero);
}
