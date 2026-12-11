using Echoa.Domain.Learning;
using System.Text;

namespace Echoa.Application.Activities;

public sealed record LearningActivity(
    string Code,
    string Version,
    string LanguageCode,
    LearningSkill Skill,
    int Difficulty,
    string Title,
    string Introduction,
    string Question,
    string CorrectFeedback,
    string IncorrectFeedback,
    IReadOnlyList<string> AcceptedAnswers,
    string? AudioText = null,
    bool PracticeOnly = false);

public sealed record ActivityEvaluation(bool IsCorrect, decimal Score, string Feedback);

/// <summary>Original local practice content and deterministic evaluation; no provider or network access.</summary>
public sealed class LearningActivityCatalog
{
    private static readonly LearningActivity[] Activities =
    [
        new("grammar-simple-past-01", "v1", "en", LearningSkill.Grammar, 2,
            "Simple Past: irregular verbs", "Use the sentence context to choose the past form of the verb.",
            "Yesterday, I ___ to the library.", "Correct. ‘Go’ becomes ‘went’ in the Simple Past.",
            "The expected form is ‘went’. In the Simple Past, ‘go’ is irregular.", ["went"]),
        new("reading-park-01", "v1", "en", LearningSkill.Reading, 1,
            "Reading: a walk by the river", "Read: ‘Last Saturday, Maya walked by the river. She saw three ducks and took a photo.’",
            "Where did Maya walk?", "Correct. The passage says Maya walked by the river.",
            "Look for the place in the first sentence: Maya walked by the river.", ["by the river", "along the river"]),
        new("reading-market-01", "v1", "en", LearningSkill.Reading, 3,
            "Reading: a visit to the market", "Read: ‘On Sunday, Leo walked to the market. He bought oranges and bread before going home.’",
            "What did Leo buy?", "Correct. The passage says Leo bought oranges and bread.",
            "Look at the second sentence: Leo bought oranges and bread.", ["oranges and bread", "bread and oranges"]),
        new("reading-library-01", "v1", "en", LearningSkill.Reading, 4,
            "Reading: a library afternoon", "Read: ‘Nora borrowed a history book from the library. She returned it the following Monday.’",
            "What did Nora borrow?", "Correct. Nora borrowed a history book.",
            "The first sentence says Nora borrowed a history book.", ["a history book", "history book"]),
        new("vocabulary-journey-01", "v1", "en", LearningSkill.Vocabulary, 2,
            "Vocabulary: journeys", "Choose the word that completes the definition.",
            "A ___ is a long trip from one place to another.", "Correct. ‘Journey’ means travelling from one place to another.",
            "The expected word is ‘journey’, a trip from one place to another.", ["journey"]),
        new("grammar-present-perfect-01", "v1", "en", LearningSkill.Grammar, 3,
            "Present Perfect: have and has", "Choose the verb that agrees with the subject.",
            "She ___ finished her homework.", "Correct. Use ‘has’ with she, he or it.",
            "Use ‘has’ with she, he or it: ‘She has finished her homework.’", ["has"]),
        new("listening-coffee-01", "v1", "en", LearningSkill.Listening, 1,
            "Listening: ordering a drink", "Listen to the short café conversation, then answer the question.",
            "What does Sam want in his coffee?", "Correct. Sam asks for his coffee black, without milk.",
            "Listen for Sam’s reply after Mia asks about milk. He wants the coffee black, which means without milk.",
            ["black", "no milk", "without milk"],
            "Mia: Would you like tea or coffee? Sam: Coffee, please. Mia: With milk? Sam: No, black, thanks."),
        new("listening-station-01", "v1", "en", LearningSkill.Listening, 2,
            "Listening: meeting at the station", "Listen to the original short dialogue, then answer the question.",
            "Where will Alex meet Jo?", "Correct. Alex will meet Jo outside the station’s main entrance.",
            "Listen for the meeting place: outside the station’s main entrance.",
            ["at the station", "outside the station", "outside the main entrance", "at the main entrance"],
            "Jo: Where should we meet? Alex: Outside the station, near the main entrance. Jo: At six? Alex: Yes, see you then."),
        new("writing-yesterday-01", "v1", "en", LearningSkill.Writing, 2,
            "Writing: a sentence about yesterday", "Use all the cue words to write one complete sentence. Change the verb to the past.",
            "Yesterday / Maya / bake / a cake", "Good sentence. ‘Bake’ becomes ‘baked’ for a finished event in the past.",
            "Use the past form ‘baked’: ‘Yesterday, Maya baked a cake.’", [
                "Yesterday, Maya baked a cake.", "Yesterday Maya baked a cake.", "Maya baked a cake yesterday."
            ]),
        new("writing-last-night-01", "v1", "en", LearningSkill.Writing, 2,
            "Writing: a film last night", "Write a complete sentence with the cues. Use the past form of ‘watch’.",
            "Last night / I / watch / a film", "Good sentence. ‘Watch’ becomes ‘watched’ for a finished event in the past.",
            "Use ‘watched’: ‘Last night, I watched a film.’", [
                "Last night, I watched a film.", "Last night I watched a film.", "I watched a film last night."
            ]),
        new("music-morning-steps-01", "v1", "en", LearningSkill.Listening, 2,
            "Music: Morning Steps", "Listen to the original Echoa demo track and complete one missing lyric word.",
            "Morning ___ is on the window.", "Correct. ‘Light’ completes the original lyric.",
            "The missing word is ‘light’: ‘Morning light is on the window.’", ["light"]),
        new("speaking-repeat-01", "v1", "en", LearningSkill.Speaking, 1,
            "Speaking: asking for directions", "Listen to an original phrase, say it aloud, then compare your local recording with the reference.",
            "Could you tell me how to get to the nearest station?", "Practice recorded. This activity is not a pronunciation assessment.",
            "Repeat the phrase at your own pace. Your recording stays in this browser and is not assessed.",
            ["practiced"], "Could you tell me how to get to the nearest station?", PracticeOnly: true)
    ];

    public IReadOnlyList<LearningActivity> GetPublished(string languageCode) =>
        Activities.Where(activity => activity.LanguageCode.Equals(languageCode, StringComparison.OrdinalIgnoreCase)
            && !activity.Code.StartsWith("music-", StringComparison.OrdinalIgnoreCase)).ToArray();

    public LearningActivity? Find(string languageCode, string code) =>
        Activities.SingleOrDefault(activity => activity.LanguageCode.Equals(languageCode, StringComparison.OrdinalIgnoreCase)
            && activity.Code.Equals(code, StringComparison.OrdinalIgnoreCase));

    public ActivityEvaluation Evaluate(LearningActivity activity, string answer)
    {
        ArgumentNullException.ThrowIfNull(activity);
        if (string.IsNullOrWhiteSpace(answer) || answer.Trim().Length > 500)
            throw new ArgumentException("Answer must contain 1–500 characters.", nameof(answer));

        var normalized = Normalize(answer);
        var correct = activity.AcceptedAnswers.Any(accepted => Normalize(accepted) == normalized);
        return EvaluationFor(activity, correct);
    }

    public ActivityEvaluation EvaluationFor(LearningActivity activity, bool isCorrect) =>
        new(isCorrect, isCorrect ? 1m : 0m,
            isCorrect ? activity.CorrectFeedback : activity.IncorrectFeedback);

    private static string Normalize(string value) => string.Join(' ', value
        .Normalize(NormalizationForm.FormKC)
        .Trim().TrimEnd('.', '!', '?')
        .Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries))
        .ToLowerInvariant();
}
