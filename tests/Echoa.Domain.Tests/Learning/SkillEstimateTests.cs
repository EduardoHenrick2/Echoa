using Echoa.Domain.Learning;

namespace Echoa.Domain.Tests.Learning;

public sealed class SkillEstimateTests
{
    [Fact]
    public void Create_NormalizesLanguageAndUtcTimestamp()
    {
        var localOffsetTime = new DateTimeOffset(2026, 12, 10, 12, 0, 0, TimeSpan.FromHours(-3));

        var estimate = SkillEstimate.Create(
            Guid.NewGuid(), " EN ", LearningSkill.Listening, 6.25m, 0.8m, "v1", localOffsetTime);

        Assert.Equal("en", estimate.LanguageCode);
        Assert.Equal(localOffsetTime.ToUniversalTime(), estimate.UpdatedAt);
        Assert.Equal(6.25m, estimate.Value);
        Assert.Equal(0.8m, estimate.Confidence);
    }

    [Theory]
    [InlineData(-0.01)]
    [InlineData(10.01)]
    public void Create_RejectsEstimateOutsideScale(decimal value)
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => SkillEstimate.Create(
            Guid.NewGuid(), "en", LearningSkill.Reading, value, 0.5m, "v1", DateTimeOffset.UtcNow));
    }

    [Fact]
    public void Create_RejectsMissingLearner()
    {
        Assert.Throws<ArgumentException>(() => SkillEstimate.Create(
            Guid.Empty, "en", LearningSkill.Listening, 5m, 0.5m, "v1", DateTimeOffset.UtcNow));
    }
}
