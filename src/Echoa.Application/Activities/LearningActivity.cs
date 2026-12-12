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
    bool PracticeOnly = false,
    string? PlanDetail = null);

public sealed record ActivityEvaluation(bool IsCorrect, decimal Score, string Feedback);

/// <summary>Original local practice content and deterministic evaluation; no provider or network access.</summary>
public sealed class LearningActivityCatalog
{
    private static readonly LearningActivity[] Activities =
    [
        new("grammar-simple-past-01", "v1", "en", LearningSkill.Grammar, 2,
            "Simple Past: irregular verbs", "Use the sentence context to choose the past form of the verb.",
            "Yesterday, I ___ to the library.", "Correct. ‘Go’ becomes ‘went’ in the Simple Past.",
            "The expected form is ‘went’. In the Simple Past, ‘go’ is irregular.", ["went"], PlanDetail: "Passado simples"),
        new("reading-park-01", "v1", "en", LearningSkill.Reading, 1,
            "Reading: a walk by the river", "Read: ‘Last Saturday, Maya walked by the river. She saw three ducks and took a photo.’",
            "Where did Maya walk?", "Correct. The passage says Maya walked by the river.",
            "Look for the place in the first sentence: Maya walked by the river.", ["by the river", "along the river"], PlanDetail: "Um passeio à beira do rio"),
        new("reading-market-01", "v1", "en", LearningSkill.Reading, 3,
            "Reading: a visit to the market", "Read: ‘On Sunday, Leo walked to the market. He bought oranges and bread before going home.’",
            "What did Leo buy?", "Correct. The passage says Leo bought oranges and bread.",
            "Look at the second sentence: Leo bought oranges and bread.", ["oranges and bread", "bread and oranges"], PlanDetail: "Uma visita ao mercado"),
        new("reading-library-01", "v1", "en", LearningSkill.Reading, 4,
            "Reading: a library afternoon", "Read: ‘Nora borrowed a history book from the library. She returned it the following Monday.’",
            "What did Nora borrow?", "Correct. Nora borrowed a history book.",
            "The first sentence says Nora borrowed a history book.", ["a history book", "history book"], PlanDetail: "Uma tarde na biblioteca"),
        new("vocabulary-journey-01", "v1", "en", LearningSkill.Vocabulary, 2,
            "Vocabulary: journeys", "Choose the word that completes the definition.",
            "A ___ is a long trip from one place to another.", "Correct. ‘Journey’ means travelling from one place to another.",
            "The expected word is ‘journey’, a trip from one place to another.", ["journey"], PlanDetail: "Palavras de viagem"),
        new("vocabulary-forecast-01", "v1", "en", LearningSkill.Vocabulary, 2,
            "Vocabulary: weather forecasts", "Use the definition to complete the sentence.",
            "A weather ___ tells us what the weather is likely to be like.",
            "Correct. A forecast is a prediction about future conditions.",
            "Use ‘forecast’ to complete ‘weather forecast’. It predicts conditions such as rain or sunshine.",
            ["forecast"], PlanDetail: "Previsão do tempo"),
        new("vocabulary-borrow-01", "v1", "en", LearningSkill.Vocabulary, 3,
            "Vocabulary: borrowing a book", "Choose the verb that means to use something temporarily and give it back.",
            "Can I ___ your dictionary until tomorrow?",
            "Correct. You borrow something from its owner and return it later.",
            "Use ‘borrow’ when you receive an item temporarily. The owner lends it to you.",
            ["borrow"], PlanDetail: "Pedir algo emprestado"),
        new("grammar-present-perfect-01", "v1", "en", LearningSkill.Grammar, 3,
            "Present Perfect: have and has", "Choose the verb that agrees with the subject.",
            "She ___ finished her homework.", "Correct. Use ‘has’ with she, he or it.",
            "Use ‘has’ with she, he or it: ‘She has finished her homework.’", ["has"], PlanDetail: "Present perfect"),
        new("grammar-first-conditional-01", "v1", "en", LearningSkill.Grammar, 3,
            "First conditional: making a plan", "Complete the result with ‘will’ and the base form of the given verb.",
            "If it rains tomorrow, we ___ indoors. (stay)",
            "Correct. Here, the if-clause uses the present and the result uses ‘will stay’.",
            "Keep ‘rains’ in the if-clause and use ‘will stay’ for the result.",
            ["will stay"], PlanDetail: "Primeiro condicional"),
        new("listening-coffee-01", "v1", "en", LearningSkill.Listening, 1,
            "Listening: ordering a drink", "Listen to the short café conversation, then answer the question.",
            "What does Sam want in his coffee?", "Correct. Sam asks for his coffee black, without milk.",
            "Listen for Sam’s reply after Mia asks about milk. He wants the coffee black, which means without milk.",
            ["black", "no milk", "without milk"],
            "Mia: Would you like tea or coffee? Sam: Coffee, please. Mia: With milk? Sam: No, black, thanks.",
            PlanDetail: "Pedir um café"),
        new("listening-station-01", "v1", "en", LearningSkill.Listening, 2,
            "Listening: meeting at the station", "Listen to the original short dialogue, then answer the question.",
            "Where will Alex meet Jo?", "Correct. Alex will meet Jo outside the station’s main entrance.",
            "Listen for the meeting place: outside the station’s main entrance.",
            ["at the station", "outside the station", "outside the main entrance", "at the main entrance"],
            "Jo: Where should we meet? Alex: Outside the station, near the main entrance. Jo: At six? Alex: Yes, see you then.",
            PlanDetail: "Encontro na estação"),
        new("listening-workshop-01", "v1", "en", LearningSkill.Listening, 3,
            "Listening: a change of time", "Listen to the announcement. Pay attention to the change in the schedule.",
            "What time will the workshop start?",
            "Correct. The workshop will start at half past four.",
            "Four was the original time. Listen for the change to half past four.",
            ["4:30", "at 4:30", "4:30 pm", "4:30 p.m.", "16:30", "four thirty", "at four thirty", "half past four", "at half past four"],
            "Hello, everyone. The workshop was going to start at four this afternoon, but the room is still in use. We’ll start at half past four instead. The room is still number twelve.",
            PlanDetail: "Mudança no horário"),
        new("listening-library-01", "v1", "en", LearningSkill.Listening, 3,
            "Listening: a library announcement", "Listen for the time and the area affected by a temporary closure.",
            "Which room will close at six?",
            "Correct. The north reading room closes at six for maintenance.",
            "Listen for the room named just before the announcement says it will close at six.",
            ["north reading room", "the north reading room"],
            "Attention, visitors. The north reading room will close at six this evening for maintenance. The computer area and the café will stay open until eight. Please take your belongings with you when leaving the reading room.",
            PlanDetail: "Aviso da biblioteca"),
        new("writing-yesterday-01", "v1", "en", LearningSkill.Writing, 2,
            "Writing: a sentence about yesterday", "Use all the cue words to write one complete sentence. Change the verb to the past.",
            "Yesterday / Maya / bake / a cake", "Good sentence. ‘Bake’ becomes ‘baked’ for a finished event in the past.",
            "Use the past form ‘baked’: ‘Yesterday, Maya baked a cake.’", [
                "Yesterday, Maya baked a cake.", "Yesterday Maya baked a cake.", "Maya baked a cake yesterday."
            ], PlanDetail: "Uma frase sobre ontem"),
        new("writing-last-night-01", "v1", "en", LearningSkill.Writing, 2,
            "Writing: a film last night", "Write a complete sentence with the cues. Use the past form of ‘watch’.",
            "Last night / I / watch / a film", "Good sentence. ‘Watch’ becomes ‘watched’ for a finished event in the past.",
            "Use ‘watched’: ‘Last night, I watched a film.’", [
                "Last night, I watched a film.", "Last night I watched a film.", "I watched a film last night."
            ], PlanDetail: "Um filme na noite anterior"),
        new("writing-routine-change-01", "v1", "en", LearningSkill.Writing, 3,
            "Writing: a change in routine",
            "Write one sentence with the cues. Use the present simple for the routine and the present continuous for today.",
            "Lena / usually take the bus / but / she / walk today",
            "Good sentence. ‘Takes’ describes Lena’s routine and ‘is walking’ describes what she’s doing today.",
            "Try: ‘Lena usually takes the bus, but she is walking today.’",
            [
                "Lena usually takes the bus, but she is walking today.", "Lena usually takes the bus but she is walking today.",
                "Lena usually takes the bus, but today she is walking.", "Lena usually takes the bus but today she is walking.",
                "Lena usually takes the bus, but she's walking today.", "Lena usually takes the bus but she's walking today.",
                "Lena usually takes the bus, but today she's walking.", "Lena usually takes the bus but today she's walking."
            ], PlanDetail: "Uma mudança de rotina"),
        new("music-morning-steps-01", "v1", "en", LearningSkill.Listening, 2,
            "Music: Morning Steps", "Listen to the original Echoa demo track and complete one missing lyric word.",
            "Morning ___ is on the window.", "Correct. ‘Light’ completes the original lyric.",
            "The missing word is ‘light’: ‘Morning light is on the window.’", ["light"]),
        new("speaking-repeat-01", "v1", "en", LearningSkill.Speaking, 1,
            "Speaking: asking for directions", "Listen to an original phrase, say it aloud, then compare your local recording with the reference.",
            "Could you tell me how to get to the nearest station?", "Practice recorded. This activity is not a pronunciation assessment.",
            "Repeat the phrase at your own pace. Your recording stays in this browser and is not assessed.",
            ["practiced"], "Could you tell me how to get to the nearest station?", PracticeOnly: true,
            PlanDetail: "Pedir informações na rua"),
        new("speaking-cafe-01", "v1", "en", LearningSkill.Speaking, 1,
            "Speaking: ordering at a café", "Imagine you're at a café. Listen, then repeat the order aloud at your own pace.",
            "I'd like a cup of tea and a slice of lemon cake, please.",
            "Practice recorded. Listen for how the speaker connects ‘cup of tea’.",
            "Say the order in two parts if you need to. Your recording stays in this browser.",
            ["practiced"], "I'd like a cup of tea and a slice of lemon cake, please.", PracticeOnly: true,
            PlanDetail: "Fazer um pedido no café"),
        new("speaking-appointment-01", "v1", "en", LearningSkill.Speaking, 2,
            "Speaking: rescheduling an appointment", "Imagine you're calling to change an appointment. Listen, then repeat the request aloud.",
            "Could we move my appointment to Thursday afternoon?",
            "Practice recorded. Listen for the emphasis on ‘Thursday afternoon’.",
            "Try saying the new day and time clearly. Your recording stays in this browser.",
            ["practiced"], "Could we move my appointment to Thursday afternoon?", PracticeOnly: true,
            PlanDetail: "Remarcar um compromisso")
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
        .Replace('’', '\'')
        .Trim().TrimEnd('.', '!', '?')
        .Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries))
        .ToLowerInvariant();
}
