using Echoa.Application.Activities;
using Echoa.Application.Estimation;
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
    [InlineData("outside the station", true)]
    [InlineData("at the main entrance", true)]
    [InlineData("at the café", false)]
    public void SecondListeningActivity_UsesItsOwnOriginalScript(string answer, bool expected)
    {
        var activity = _catalog.Find("en", "listening-station-01")!;

        Assert.Equal(LearningSkill.Listening, activity.Skill);
        Assert.Contains("Where should we meet?", activity.AudioText);
        Assert.Equal(expected, _catalog.Evaluate(activity, answer).IsCorrect);
    }

    [Theory]
    [InlineData("the north reading room", true)]
    [InlineData("the computer area", false)]
    public void FourthListeningActivity_UsesOriginalAnnouncementAndChecksTheRoom(string answer, bool expected)
    {
        var activity = _catalog.Find("en", "listening-library-01")!;

        Assert.Equal(LearningSkill.Listening, activity.Skill);
        Assert.Contains("north reading room will close at six", activity.AudioText);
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

    [Theory]
    [InlineData("Last night I watched a film.", true)]
    [InlineData("I watched a film last night.", true)]
    [InlineData("Last night, I watch a film.", false)]
    public void SecondWritingActivity_AcceptsEquivalentCompositions(string answer, bool expected)
    {
        var activity = _catalog.Find("en", "writing-last-night-01")!;

        Assert.Equal(LearningSkill.Writing, activity.Skill);
        Assert.Equal(expected, _catalog.Evaluate(activity, answer).IsCorrect);
    }

    [Fact]
    public void PublishedPlanLessons_ProvideIndependentEvidenceForEachAssessedSkill()
    {
        var planLessons = _catalog.GetPublished("en").Where(activity => activity.PlanDetail is not null)
            .ToLookup(activity => activity.Skill);
        var assessedSkills = Enum.GetValues<LearningSkill>().Where(skill => skill != LearningSkill.Speaking);
        foreach (var skill in assessedSkills)
        {
            Assert.True(planLessons[skill].Select(activity => (activity.Code, activity.Version)).Distinct().Count()
                >= AdaptiveSkillEstimator.MinimumIndependentActivities);
            Assert.All(planLessons[skill], activity => Assert.False(activity.PracticeOnly));
        }
        Assert.All(planLessons[LearningSkill.Listening], activity => Assert.False(string.IsNullOrWhiteSpace(activity.AudioText)));
        Assert.Equal(3, planLessons[LearningSkill.Speaking].Count());
        Assert.All(planLessons[LearningSkill.Speaking], activity =>
        {
            Assert.True(activity.PracticeOnly);
            Assert.Equal(activity.Question, activity.AudioText);
        });
    }

    [Theory]
    [InlineData("listening-workshop-01", "half past four", true)]
    [InlineData("listening-workshop-01", "16:30", true)]
    [InlineData("listening-workshop-01", "four", false)]
    [InlineData("vocabulary-forecast-01", "forecast", true)]
    [InlineData("vocabulary-forecast-01", "climate", false)]
    [InlineData("vocabulary-borrow-01", "borrow", true)]
    [InlineData("vocabulary-borrow-01", "lend", false)]
    [InlineData("grammar-first-conditional-01", "will stay", true)]
    [InlineData("grammar-first-conditional-01", "will stayed", false)]
    [InlineData("writing-routine-change-01", "Lena usually takes the bus, but today she’s walking.", true)]
    [InlineData("writing-routine-change-01", "Lena usually take the bus but she walks today.", false)]
    public void NewPlanLessons_ScoreTheirOwnOriginalPrompts(string code, string answer, bool expected)
    {
        var activity = _catalog.Find("en", code);
        Assert.NotNull(activity);
        Assert.Equal(expected, _catalog.Evaluate(activity, answer).IsCorrect);
    }

    [Fact]
    public void SpeakingRepeat_IsOriginalAndMarkedAsParticipationWithoutAssessment()
    {
        var activity = _catalog.Find("en", "speaking-repeat-01")!;

        Assert.Equal(LearningSkill.Speaking, activity.Skill);
        Assert.True(activity.PracticeOnly);
        Assert.Contains("Could you tell me", activity.AudioText);
        Assert.Contains("not a pronunciation assessment", activity.CorrectFeedback);
    }
}
