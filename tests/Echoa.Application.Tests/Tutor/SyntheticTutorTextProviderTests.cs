using Echoa.Application.Tutor;

namespace Echoa.Application.Tests.Tutor;

public sealed class SyntheticTutorTextProviderTests
{
    private readonly SyntheticTutorTextProvider _tutor = new();

    [Fact]
    public void Reply_PastTensePromptReturnsFixedGrammarHint()
    {
        var reply = _tutor.Reply("en", "Can you explain the past tense?");

        Assert.Contains("Simple Past tip", reply.Text);
        Assert.Equal("synthetic-local-demo", reply.Mode);
        Assert.False(reply.ConversationPersisted);
    }

    [Fact]
    public void Reply_NeverIncludesUserInputInFixedResponse()
    {
        const string privateText = "my private phrase is 47-blue-owl";

        var reply = _tutor.Reply("en", privateText);

        Assert.DoesNotContain(privateText, reply.Text);
        Assert.False(reply.ConversationPersisted);
    }

    [Fact]
    public void Reply_RejectsEmptyAndOverlongMessages()
    {
        Assert.Throws<ArgumentException>(() => _tutor.Reply("en", "  "));
        Assert.Throws<ArgumentException>(() => _tutor.Reply("en", new string('a', 1001)));
    }

    [Fact]
    public void Reply_ReportsUnsupportedLanguageWithoutExternalProvider()
    {
        var reply = _tutor.Reply("pt", "practice");

        Assert.Contains("supports English only", reply.Text);
        Assert.Equal("synthetic-local-demo", reply.Mode);
    }
}
