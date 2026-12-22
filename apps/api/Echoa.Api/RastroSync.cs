using System.Net.Http.Headers;
using System.Net.Http.Json;
using Echoa.Application.Activities;
using Echoa.Application.Integrations;
using Echoa.Domain.Learning;
using Echoa.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Echoa.Api;

public sealed class RastroOptions
{
    /// <summary>Only this account can use YouTube songs and send progress to Rastro. Empty disables both.</summary>
    public string OwnerEmail { get; set; } = "";
    /// <summary>Full endpoint, for example https://rastro.example/api/integracoes/echoa.</summary>
    public string Url { get; set; } = "";
    public string Secret { get; set; } = "";

    public bool IsOwner(EchoaUser user) =>
        !string.IsNullOrWhiteSpace(OwnerEmail) &&
        string.Equals(OwnerEmail.Trim(), user.Email, StringComparison.OrdinalIgnoreCase);

    /// <summary>The secret never travels over plain HTTP, except to this machine during development.</summary>
    public bool TryGetEndpoint(out Uri endpoint) =>
        Uri.TryCreate(Url, UriKind.Absolute, out endpoint!) &&
        (endpoint.Scheme == Uri.UriSchemeHttps || (endpoint.Scheme == Uri.UriSchemeHttp && endpoint.IsLoopback)) &&
        Secret.Trim().Length >= 32;
}

public sealed record RastroSyncResult(string Status, int SessionsCreated = 0, int CardsCreated = 0)
{
    public bool Sent => Status == "sent";
}

/// <summary>
/// Sends the owner's full current progress. Every send carries the whole state and Rastro ignores
/// repeated items, so a failed send needs no queue: the next one corrects it.
/// </summary>
public sealed class RastroSync(
    EchoaDbContext db, LearningActivityCatalog catalog, IHttpClientFactory clients,
    IOptions<RastroOptions> options, ILogger<RastroSync> logger)
{
    public const string ClientName = "rastro";

    public async Task<RastroSyncResult> SendAsync(EchoaUser user, CancellationToken cancellationToken)
    {
        if (!options.Value.IsOwner(user)) return new("not_owner");
        if (!options.Value.TryGetEndpoint(out var endpoint)) return new("not_configured");
        if (RastroContract.Language(user.LearningLanguage) is not { } language) return new("unsupported_language");
        try
        {
            var payload = await BuildAsync(user, language, DateTimeOffset.UtcNow, cancellationToken);
            using var request = new HttpRequestMessage(HttpMethod.Post, endpoint) { Content = JsonContent.Create(payload) };
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", options.Value.Secret.Trim());
            using var response = await clients.CreateClient(ClientName).SendAsync(request, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                logger.LogWarning("Rastro refused the progress snapshot with status {Status}.", (int)response.StatusCode);
                return new("rejected");
            }
            var receipt = await response.Content.ReadFromJsonAsync<Receipt>(cancellationToken);
            return new("sent", receipt?.SessionsCreated ?? 0, receipt?.CardsCreated ?? 0);
        }
        // Practice must never fail because Rastro is down, slow or answers something unexpected.
        catch (Exception error) when (error is not OperationCanceledException || !cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning("Rastro could not be reached: {ErrorType}.", error.GetType().Name);
            return new("unavailable");
        }
    }

    private async Task<RastroPayload> BuildAsync(
        EchoaUser user, string language, DateTimeOffset now, CancellationToken cancellationToken)
    {
        var code = user.LearningLanguage;
        var overall = await db.ProficiencyEstimates.AsNoTracking()
            .Where(item => item.LearnerId == user.Id && item.LanguageCode == code)
            .OrderByDescending(item => item.UpdatedAt).FirstOrDefaultAsync(cancellationToken);
        var estimates = await db.SkillEstimates.AsNoTracking()
            .Where(item => item.LearnerId == user.Id && item.LanguageCode == code)
            .OrderByDescending(item => item.UpdatedAt).ToListAsync(cancellationToken);
        var experience = await db.ExperienceLedger.AsNoTracking()
            .Where(entry => entry.LearnerId == user.Id)
            .Select(entry => new { entry.EarnedAt, entry.Points }).ToListAsync(cancellationToken);
        var awards = await db.AchievementAwards.AsNoTracking()
            .Where(award => award.LearnerId == user.Id).ToListAsync(cancellationToken);
        var attempts = await db.ActivityAttempts.AsNoTracking()
            .Where(attempt => attempt.LearnerId == user.Id && attempt.LanguageCode == code
                && attempt.Status == ActivityAttemptStatus.Completed && attempt.CompletedAt != null)
            .OrderByDescending(attempt => attempt.CompletedAt)
            .Take(RastroContract.MaxSessions).ToListAsync(cancellationToken);
        var cards = await db.VocabularyReviewCards.AsNoTracking()
            .Where(card => card.LearnerId == user.Id && card.LanguageCode == code)
            // Cards never reviewed here are the newest ones, so they go first when there are too many.
            .OrderBy(card => card.LastReviewedAt != null).ThenByDescending(card => card.LastReviewedAt)
            .Take(RastroContract.MaxCards).ToListAsync(cancellationToken);

        var totalXp = experience.Sum(entry => (long)entry.Points);
        var names = AchievementCatalog.All.ToDictionary(definition => definition.Code, definition => definition.Name);
        return new RastroPayload(
            RastroContract.Version,
            new RastroProgress(
                language, now,
                overall is null ? null : new RastroEstimate(overall.Value, overall.Confidence),
                Enum.GetValues<LearningSkill>().Select(skill =>
                {
                    var estimate = estimates.FirstOrDefault(item => item.Skill == skill);
                    return new RastroSkill(skill.ToString(), estimate?.Value, estimate?.Confidence, estimate?.EvidenceCount ?? 0);
                }).ToArray(),
                totalXp,
                ExperienceLedgerEntry.LevelForTotalXp(totalXp),
                GamificationProgress.CurrentStreakDays(
                    experience.Select(entry => DateOnly.FromDateTime(entry.EarnedAt.UtcDateTime)),
                    DateOnly.FromDateTime(now.UtcDateTime)),
                experience.Count,
                awards.Select(award => new RastroAchievement(
                    award.AchievementCode, names.GetValueOrDefault(award.AchievementCode, award.AchievementCode), award.EarnedAt)).ToArray()),
            attempts.Select(attempt => new RastroSession(
                attempt.Id, RastroContract.SessionType(attempt.Skill), language,
                RastroContract.DurationSeconds(attempt.StartedAt, attempt.CompletedAt!.Value),
                RastroContract.Score(attempt.Score),
                RastroContract.Topic(attempt.ActivityCode, catalog.Find(attempt.LanguageCode, attempt.ActivityCode)?.Title),
                attempt.CompletedAt.Value)).ToArray(),
            cards.Select(card => new RastroCard(card.Term, card.Meaning, language)).ToArray());
    }

    private sealed record Receipt(int SessionsCreated, int CardsCreated);
}
