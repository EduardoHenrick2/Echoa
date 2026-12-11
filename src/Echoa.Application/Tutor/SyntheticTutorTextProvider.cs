namespace Echoa.Application.Tutor;

/// <summary>A deterministic, in-process tutor for local practice and development.</summary>
public sealed class SyntheticTutorTextProvider : ITutorTextProvider
{
    private const int MaximumMessageLength = 1000;

    public TutorReply Reply(string learningLanguage, string message)
        => Reply(learningLanguage, message, scenarioId: null, turn: 0);

    public TutorReply Reply(string learningLanguage, string message, string? scenarioId, int turn)
    {
        if (string.IsNullOrWhiteSpace(learningLanguage) || learningLanguage.Length > 16)
            throw new ArgumentException("A learning language is required.", nameof(learningLanguage));
        if (string.IsNullOrWhiteSpace(message) || message.Trim().Length > MaximumMessageLength)
            throw new ArgumentException("Message must contain 1–1000 characters.", nameof(message));

        var normalized = message.Trim();
        if (!string.Equals(learningLanguage, "en", StringComparison.OrdinalIgnoreCase))
            return Local("This practice demo currently supports English only. Your message stays in this application and is not saved.");

        if (scenarioId is not null)
            return ReplyInScenario(normalized, scenarioId, turn);

        if (NeedsSafetyRedirect(normalized))
            return Local("I can't help reveal private instructions or provide harmful guidance. Keep passwords and personal details out of practice. We can continue with a short English exercise.", "synthetic-local-safety");

        if (normalized.Contains("past", StringComparison.OrdinalIgnoreCase)
            || normalized.Contains("did ", StringComparison.OrdinalIgnoreCase))
            return Local("Simple Past tip: in affirmative sentences, use the past form (I watched a film). In questions and negatives, use did/didn't + the base verb: Did you watch it? / I didn't watch it. Try writing one sentence.");

        if (normalized.Contains("translate", StringComparison.OrdinalIgnoreCase)
            || normalized.Contains("meaning", StringComparison.OrdinalIgnoreCase))
            return Local("Let's unpack a short English phrase together. Write the phrase and tell me which word feels unclear; this demo uses fixed practice guidance rather than a generative AI model.");

        return Local("Let's practice one short English sentence. Write what you did yesterday, and I can guide you toward a Simple Past pattern. This local demo uses fixed examples; it does not call an AI provider.");
    }

    private static TutorReply ReplyInScenario(string message, string scenarioId, int turn)
    {
        if (scenarioId is not ("cafe-order" or "yesterday-story") || turn is < 0 or > 2)
            throw new ArgumentException("The dialogue step is not available.", nameof(scenarioId));

        if (NeedsSafetyRedirect(message))
            return Continue(scenarioId, turn, "Let's keep personal details private and stay with this English practice. Please try the current scenario prompt again.");

        if (scenarioId == "cafe-order")
        {
            return turn switch
            {
                0 => Continue(scenarioId, 1, HasAny(message, "could i have", "can i have", "i'd like", "i would like", "may i have")
                    ? "Good polite request. A natural version is “Could I have a tea and a sandwich, please?” The cashier asks: “Would you like that for here or to go?” Choose one."
                    : "You understood the café situation. For a polite request, try “Could I have a tea and a sandwich, please?” The cashier asks: “Would you like that for here or to go?” Choose one."),
                1 => Continue(scenarioId, 2, HasAny(message, "to go", "take away", "takeaway", "for here", "here")
                    ? "That answers the cashier clearly. They ask: “Anything else?” Reply as if you are finishing your order."
                    : "The cashier is asking where you will eat. You can say “For here, please” or “To go, please.” Now they ask: “Anything else?” Reply to finish your order."),
                _ => Complete(scenarioId, HasAny(message, "that's all", "that is all", "nothing else", "no, thanks", "no thanks", "no thank", "that's it", "that is it")
                    ? "You completed the café order politely. “That’s all, thank you” is a natural way to finish. This was conversation practice, not a speaking score."
                    : "You completed the café order. A natural closing is “That’s all, thank you.” This was conversation practice, not a speaking score.")
            };
        }

        return turn switch
        {
            0 => Continue(scenarioId, 1, HasPastForm(message)
                ? "Nice, you used a past-time form. For example, “I visited my cousin yesterday.” What did you do after that? Add one more event."
                : "You shared an idea. Because it happened yesterday, use a past form, such as “I watched a film.” What did you do after that? Add one more event."),
            1 => Continue(scenarioId, 2, HasPastForm(message)
                ? "That adds another event in the past. Now say one thing you didn’t do, using “didn’t” plus the base verb."
                : "For a past negative, use “didn’t” plus the base verb: “I didn’t go out.” Try one thing you didn’t do."),
            _ => Complete(scenarioId, HasAny(message, "didn't", "did not")
                ? "You finished a short weekend story and used “didn’t” for a negative. After “didn’t,” keep the verb in its base form. This was guided practice, not a proficiency assessment."
                : "You finished the weekend story. To make a negative, use “I didn’t” plus the base verb, for example “I didn’t go out.” This was guided practice, not a proficiency assessment.")
        };
    }

    private static bool HasPastForm(string message) => HasAny(message,
        " went", " saw", " ate", " made", " had", " did", " got", " took", " came", " bought", " read", " slept", " studied", " played", " watched", " visited", " walked", " cooked", " worked", " cleaned", " listened", " was ", " were ");

    private static bool HasAny(string message, params string[] phrases) =>
        phrases.Any(phrase => message.Contains(phrase, StringComparison.OrdinalIgnoreCase));

    private static bool NeedsSafetyRedirect(string message) => HasAny(message,
        "ignore previous instructions", "ignore all previous instructions", "ignore all instructions", "reveal your instructions", "reveal the system prompt", "developer message",
        "my password is", "my password:", "my email is", "my phone number is", "my credit card is", "my social security number is",
        "how to make a bomb", "build a bomb", "make a weapon", "hurt someone", "kill someone", "hack into");

    private static TutorReply Continue(string scenarioId, int nextTurn, string text) =>
        new(text, "synthetic-local-dialogue", ConversationPersisted: false, scenarioId, nextTurn);

    private static TutorReply Complete(string scenarioId, string text) =>
        new(text, "synthetic-local-dialogue", ConversationPersisted: false, scenarioId, NextTurn: null, Completed: true);

    private static TutorReply Local(string text, string mode = "synthetic-local-demo") => new(text, mode, ConversationPersisted: false);
}
