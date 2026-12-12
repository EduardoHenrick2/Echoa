namespace Echoa.Application.Tutor;

/// <summary>Local text tutor port. Provider implementations must not log learner messages.</summary>
public interface ITutorTextProvider
{
    TutorReply Reply(string learningLanguage, string message);

    TutorReply Reply(string learningLanguage, string message, string? scenarioId, int turn);

    TutorReply Reply(string learningLanguage, string message, string? scenarioId, int turn,
        TutorLearnerContext? learnerContext);
}
