namespace Echoa.Application.Tutor;

/// <summary>A deterministic, in-process tutor for local practice and development.</summary>
public sealed class SyntheticTutorTextProvider : ITutorTextProvider
{
    private const int MaximumMessageLength = 1000;

    public TutorReply Reply(string learningLanguage, string message)
    {
        if (string.IsNullOrWhiteSpace(learningLanguage) || learningLanguage.Length > 16)
            throw new ArgumentException("A learning language is required.", nameof(learningLanguage));
        if (string.IsNullOrWhiteSpace(message) || message.Trim().Length > MaximumMessageLength)
            throw new ArgumentException("Message must contain 1–1000 characters.", nameof(message));

        var normalized = message.Trim();
        if (!string.Equals(learningLanguage, "en", StringComparison.OrdinalIgnoreCase))
            return Local("This practice demo currently supports English only. Your message stays in this application and is not saved.");

        if (normalized.Contains("past", StringComparison.OrdinalIgnoreCase)
            || normalized.Contains("did ", StringComparison.OrdinalIgnoreCase))
            return Local("Simple Past tip: in affirmative sentences, use the past form (I watched a film). In questions and negatives, use did/didn't + the base verb: Did you watch it? / I didn't watch it. Try writing one sentence.");

        if (normalized.Contains("translate", StringComparison.OrdinalIgnoreCase)
            || normalized.Contains("meaning", StringComparison.OrdinalIgnoreCase))
            return Local("Let's unpack a short English phrase together. Write the phrase and tell me which word feels unclear; this demo uses fixed practice guidance rather than a generative AI model.");

        return Local("Let's practice one short English sentence. Write what you did yesterday, and I can guide you toward a Simple Past pattern. This local demo uses fixed examples; it does not call an AI provider.");
    }

    private static TutorReply Local(string text) => new(text, "synthetic-local-demo", ConversationPersisted: false);
}
