namespace Echoa.Api;

public sealed record TutorRequest(string Message, string? ScenarioId = null, int Turn = 0, string? StateToken = null,
    bool IncludeMyProgress = false);
