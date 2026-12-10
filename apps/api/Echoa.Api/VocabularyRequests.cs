namespace Echoa.Api;

public sealed record CreateVocabularyCardRequest(string Term, string Meaning);
public sealed record ReviewVocabularyCardRequest(int Grade);
public sealed record StartActivityAttemptRequest(Guid? DailyPlanItemId);
public sealed record SubmitActivityAnswerRequest(string Answer);
