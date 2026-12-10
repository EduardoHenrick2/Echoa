using Echoa.Application.Activities;
using Echoa.Domain.Learning;

namespace Echoa.Application.Tests.Activities;

public sealed class LearningActivityCatalogTests
{
    private readonly LearningActivityCatalog _catalog = new();

    [Fact]
    public void PublishedActivities_AreOriginalAndFilteredToLanguage()
    {
        var activities = _catalog.GetPublished("en");

        Assert.True(activities.Count >= 3);
        Assert.All(activities, activity => Assert.NotEmpty(activity.AcceptedAnswers));
        Assert.DoesNotContain(activities, activity => activity.LanguageCode != "en");
    }

    [Theory]
    [InlineData(" went ", true)]
    [InlineData("WENT!", true)]
    [InlineData("go", false)]
    public void Evaluate_IsCaseAndWhitespaceTolerant(string answer, bool expected)
    {
        var activity = _catalog.Find("en", "grammar-simple-past-01")!;

        Assert.Equal(expected, _catalog.Evaluate(activity, answer).IsCorrect);
    }

    [Fact]
    public void Evaluate_RejectsEmptyAndOverlongAnswers()
    {
        var activity = _catalog.Find("en", "grammar-simple-past-01")!;

        Assert.Throws<ArgumentException>(() => _catalog.Evaluate(activity, " "));
        Assert.Throws<ArgumentException>(() => _catalog.Evaluate(activity, new string('x', 501)));
    }

    [Theory]
    [InlineData("black", true)]
    [InlineData("without milk", true)]
    [InlineData("with milk", false)]
    public void ListeningActivity_HasOriginalAudioScriptAndScoresResponse(string answer, bool expected)
    {
        var activity = _catalog.Find("en", "listening-coffee-01")!;

        Assert.Equal(LearningSkill.Listening, activity.Skill);
        Assert.Contains("Would you like tea or coffee?", activity.AudioText);
        Assert.Equal(expected, _catalog.Evaluate(activity, answer).IsCorrect);
    }

    [Theory]
    [InlineData("Yesterday, Maya baked a cake.", true)]
    [InlineData("Maya baked a cake yesterday.", true)]
    [InlineData("Yesterday, Maya bake a cake.", false)]
    public void WritingActivity_AcceptsEquivalentPastTenseSentences(string answer, bool expected)
    {
        var activity = _catalog.Find("en", "writing-yesterday-01")!;

        Assert.Equal(LearningSkill.Writing, activity.Skill);
        Assert.Equal(expected, _catalog.Evaluate(activity, answer).IsCorrect);
    }
}
