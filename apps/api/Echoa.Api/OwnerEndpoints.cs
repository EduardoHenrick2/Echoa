using System.Security.Claims;
using Echoa.Application.Integrations;
using Echoa.Domain.Learning;
using Echoa.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Echoa.Api;

public sealed record CompleteSongRequest(
    string? Artist, string? Title, string? Mode, int CorrectWords, int TotalWords, int DurationSeconds);

/// <summary>Personal features restricted to the configured owner. Everyone else receives 404.</summary>
public static class OwnerEndpoints
{
    private static readonly Dictionary<string, int> DifficultyByMode = new(StringComparer.Ordinal)
    {
        ["choose"] = 1, ["fill"] = 2, ["full"] = 3
    };

    public static void MapOwnerEndpoints(this WebApplication app)
    {
        app.MapGet("/api/v1/rastro/status", async (
            ClaimsPrincipal principal, UserManager<EchoaUser> users, IOptions<RastroOptions> options) =>
        {
            var user = await users.GetUserAsync(principal);
            return user is null || !options.Value.IsOwner(user)
                ? Results.NotFound()
                : Results.Ok(new { configured = options.Value.TryGetEndpoint(out _) });
        }).RequireAuthorization().WithName("GetRastroStatus").WithTags("Rastro");

        app.MapPost("/api/v1/rastro/sync", async (
            ClaimsPrincipal principal, UserManager<EchoaUser> users, IOptions<RastroOptions> options,
            RastroSync rastro, CancellationToken cancellationToken) =>
        {
            var user = await users.GetUserAsync(principal);
            if (user is null || !options.Value.IsOwner(user)) return Results.NotFound();
            var result = await rastro.SendAsync(user, cancellationToken);
            return Results.Json(new { result.Status, result.SessionsCreated, result.CardsCreated },
                statusCode: result.Sent ? StatusCodes.Status200OK : StatusCodes.Status502BadGateway);
        }).RequireAuthorization().WithName("SyncRastro").WithTags("Rastro");

        app.MapPost("/api/v1/music/youtube/sessions", async (
            CompleteSongRequest request, HttpRequest httpRequest, ClaimsPrincipal principal,
            UserManager<EchoaUser> users, EchoaDbContext db, IOptions<RastroOptions> options,
            RastroSync rastro, CancellationToken cancellationToken) =>
        {
            var user = await users.GetUserAsync(principal);
            if (user is null || !options.Value.IsOwner(user)) return Results.NotFound();
            var key = httpRequest.Headers["Idempotency-Key"].ToString();
            if (!Guid.TryParse(key, out _)) return Results.BadRequest(new { error = "valid_idempotency_key_required" });
            if (string.IsNullOrWhiteSpace(request.Artist) || request.Artist.Length > 200
                || string.IsNullOrWhiteSpace(request.Title) || request.Title.Length > 200
                || request.Mode is null || !DifficultyByMode.TryGetValue(request.Mode, out var difficulty)
                || request.TotalWords is < 1 or > 5000
                || request.CorrectWords < 0 || request.CorrectWords > request.TotalWords
                || request.DurationSeconds is < 1 or > 14400)
                return Results.BadRequest(new { error = "invalid_song_session" });

            var prior = await FindAsync(db, user.Id, key, cancellationToken);
            if (prior is not null) return Results.Ok(prior);

            var completedAt = DateTimeOffset.UtcNow;
            var attempt = LearningActivityAttempt.Start(user.Id, user.LearningLanguage,
                RastroContract.SongActivityCode(request.Artist, request.Title), request.Mode,
                LearningSkill.Listening, difficulty, null, key, completedAt.AddSeconds(-request.DurationSeconds));
            attempt.Complete(Math.Round((decimal)request.CorrectWords / request.TotalWords, 2), completedAt);
            db.ActivityAttempts.Add(attempt);
            // XP and streak only. Accuracy is measured in the browser, so it never becomes proficiency evidence.
            var xp = await ActivityRewards.GrantAsync(db, attempt, cancellationToken);
            try { await db.SaveChangesAsync(cancellationToken); }
            catch (DbUpdateException)
            {
                db.ChangeTracker.Clear();
                var concurrent = await FindAsync(db, user.Id, key, cancellationToken);
                return concurrent is null ? Results.Conflict(new { error = "song_session_conflict" }) : Results.Ok(concurrent);
            }
            var sync = await rastro.SendAsync(user, cancellationToken);
            return Results.Ok(new SongResult(attempt.Id, attempt.Score, xp.Points, false, sync.Status));
        }).RequireAuthorization().WithName("CompleteYouTubeSong").WithTags("Music");
    }

    private static async Task<SongResult?> FindAsync(
        EchoaDbContext db, Guid learnerId, string key, CancellationToken cancellationToken) =>
        await (from attempt in db.ActivityAttempts.AsNoTracking()
               join entry in db.ExperienceLedger.AsNoTracking() on attempt.Id equals entry.AttemptId
               where attempt.LearnerId == learnerId && attempt.IdempotencyKey == key
               select new SongResult(attempt.Id, attempt.Score, entry.Points, true, null))
            .SingleOrDefaultAsync(cancellationToken);

    private sealed record SongResult(Guid AttemptId, decimal? Score, int XpAwarded, bool Replayed, string? RastroStatus);
}
