namespace Echoa.Application.Tutor;

public sealed record TutorReply(
    string Text,
    string Mode,
    bool ConversationPersisted,
    string? ScenarioId = null,
    int? NextTurn = null,
    bool Completed = false);
