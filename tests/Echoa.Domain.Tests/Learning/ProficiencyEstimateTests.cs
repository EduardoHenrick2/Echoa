using Echoa.Domain.Learning;

namespace Echoa.Domain.Tests.Learning;

public sealed class ProficiencyEstimateTests
{
    [Fact]
    public void Create_PreservesSeparateProficiencyAndConfidenceScores()
    {
        var proficiency = ProficiencyEstimate.Create(
            Guid.NewGuid(), "en", 5.1m, 0.42m, "assessment-v1", DateTimeOffset.UtcNow);

        Assert.Equal(5.1m, proficiency.Value);
        Assert.Equal(0.42m, proficiency.Confidence);
        Assert.Equal("assessment-v1", proficiency.AlgorithmVersion);
    }

    [Theory]
    [InlineData(-0.01)]
    [InlineData(10.01)]
    public void Create_RejectsValuesOutsideScale(decimal value)
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => ProficiencyEstimate.Create(
            Guid.NewGuid(), "en", value, 0.5m, "v1", DateTimeOffset.UtcNow));
    }
}
