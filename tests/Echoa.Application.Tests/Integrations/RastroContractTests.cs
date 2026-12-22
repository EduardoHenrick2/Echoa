using System.Text.Json;
using Echoa.Application.Integrations;
using Echoa.Domain.Learning;

namespace Echoa.Application.Tests.Integrations;

public sealed class RastroContractTests
{
    private static readonly DateTimeOffset Start = new(2026, 12, 22, 17, 0, 0, TimeSpan.Zero);

    [Theory]
    [InlineData(LearningSkill.Listening, "listening_exercise")]
    [InlineData(LearningSkill.Speaking, "speaking_practice")]
    [InlineData(LearningSkill.Reading, "lesson")]
    [InlineData(LearningSkill.Writing, "lesson")]
    [InlineData(LearningSkill.Grammar, "lesson")]
    [InlineData(LearningSkill.Vocabulary, "lesson")]
    public void SessionType_UsesOnlyNamesRastroKnows(LearningSkill skill, string expected) =>
        Assert.Equal(expected, RastroContract.SessionType(skill));

    [Fact]
    public void Score_ConvertsToPercentAndKeepsMissingScoresNull()
    {
        Assert.Equal(96, RastroContract.Score(0.955m));
        Assert.Equal(0, RastroContract.Score(0m));
        Assert.Equal(100, RastroContract.Score(1m));
        Assert.Null(RastroContract.Score(null));
    }

    [Fact]
    public void Language_MapsEnglishAndRejectsOthers()
    {
        Assert.Equal("en-US", RastroContract.Language("en"));
        Assert.Null(RastroContract.Language("fr"));
    }

    [Fact]
    public void DurationSeconds_IsBoundedToTheRastroLimit()
    {
        Assert.Equal(262, RastroContract.DurationSeconds(Start, Start.AddSeconds(262.9)));
        Assert.Equal(1800, RastroContract.DurationSeconds(Start, Start.AddHours(9)));
        Assert.Equal(0, RastroContract.DurationSeconds(Start, Start.AddSeconds(-5)));
    }

    [Fact]
    public void SongCode_FitsTheColumnAndBecomesAReadableTopic()
    {
        var code = RastroContract.SongActivityCode(" The Example Band ", "Morning\0 Steps").ToLowerInvariant();
        Assert.Equal("youtube:the example band – morning steps", code);
        Assert.Equal("Música: The Example Band – Morning Steps", RastroContract.Topic(code, null));
        Assert.Equal("Lesson title", RastroContract.Topic("reading-park-01", "Lesson title"));

        var longCode = RastroContract.SongActivityCode(new string('a', 50), string.Concat(Enumerable.Repeat("🎵", 60)));
        Assert.True(longCode.Length <= 80);
        Assert.False(char.IsHighSurrogate(longCode[^1]));
    }

    /// <summary>The same JSON is parsed by Rastro's own test suite. Change both together.</summary>
    [Fact]
    public void Payload_SerializesToTheAgreedVersion1Json()
    {
        var payload = new RastroPayload(RastroContract.Version,
            new RastroProgress("en-US", Start, null,
                [new("Listening", 6.4m, 0.68m, 8), new("Speaking", null, null, 0)],
                340, 4, 5, 22, [new("three-day-streak", "Ritmo constante", Start)]),
            [new(Guid.Parse("3f0c1f0e-6b1b-4e39-9a55-0d3f5b7f1a11"), "speaking_practice", "en-US", 262, null, "Topic", Start)],
            [new("further", "mais longe", "en-US")]);

        var json = JsonSerializer.Serialize(payload, new JsonSerializerOptions(JsonSerializerDefaults.Web));

        Assert.Equal(
            """{"version":1,"progress":{"language":"en-US","asOf":"2026-12-22T17:00:00+00:00","overall":null,"skills":[{"skill":"Listening","value":6.4,"confidence":0.68,"evidenceCount":8},{"skill":"Speaking","value":null,"confidence":null,"evidenceCount":0}],"totalXp":340,"gameLevel":4,"streakDays":5,"completedActivities":22,"achievements":[{"code":"three-day-streak","name":"Ritmo constante","earnedAt":"2026-12-22T17:00:00+00:00"}]},"sessions":[{"id":"3f0c1f0e-6b1b-4e39-9a55-0d3f5b7f1a11","type":"speaking_practice","language":"en-US","durationSeconds":262,"score":null,"topic":"Topic","occurredAt":"2026-12-22T17:00:00+00:00"}],"cards":[{"term":"further","definition":"mais longe","language":"en-US"}]}""",
            json);
    }
}
