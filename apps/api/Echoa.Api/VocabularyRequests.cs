namespace Echoa.Api;

public sealed record CreateVocabularyCardRequest(string Term, string Meaning);
public sealed record ReviewVocabularyCardRequest(int Grade);
