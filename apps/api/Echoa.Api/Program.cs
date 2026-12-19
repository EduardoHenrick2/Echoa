using Echoa.Api;
using Echoa.Api.Security;
using Echoa.Infrastructure.Persistence;
using Echoa.Infrastructure.Email;
using Echoa.Domain.Learning;
using Echoa.Application.Tutor;
using Echoa.Application.Activities;
using Echoa.Application.Music;
using Echoa.Application.Estimation;
using Echoa.Application.Learning;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.DataProtection.KeyManagement;
using Microsoft.AspNetCore.DataProtection.Repositories;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Options;
using Microsoft.Extensions.Logging;

var builder = WebApplication.CreateBuilder(args);

builder.Logging.ClearProviders();
builder.Logging.AddJsonConsole(options => options.JsonWriterOptions = new JsonWriterOptions { Indented = false });
builder.Logging.AddFilter("Microsoft.AspNetCore.Identity", LogLevel.Warning);
if (!builder.Environment.IsDevelopment())
    builder.Logging.AddFilter("Microsoft.AspNetCore.Hosting.Diagnostics", LogLevel.Warning); // avoid confirmation tokens in request logs
builder.Services.AddOpenApi();
builder.Services.AddOptions<ForwardedHeadersOptions>()
    .Configure(options => ReverseProxyConfiguration.Apply(builder.Configuration, options))
    .ValidateOnStart();
builder.Services.AddOptions<EchoaDatabaseOptions>()
    .Configure(options => options.ConnectionString = builder.Configuration.GetConnectionString("Echoa") ?? string.Empty)
    .Validate(options => !string.IsNullOrWhiteSpace(options.ConnectionString),
        "ConnectionStrings:Echoa must be configured before the API starts.")
    .ValidateOnStart();
builder.Services.AddRateLimiter(IdentityRateLimiting.Configure);
builder.Services.AddDbContext<EchoaDbContext>((services, options) =>
    options.UseNpgsql(services.GetRequiredService<IOptions<EchoaDatabaseOptions>>().Value.ConnectionString));
builder.Services.AddSingleton<ITutorTextProvider, SyntheticTutorTextProvider>();
builder.Services.AddSingleton<LearningActivityCatalog>();
builder.Services.AddSingleton<OriginalMusicCatalog>();
builder.Services.AddSingleton<AdaptiveSkillEstimator>();
builder.Services.AddSingleton<DailyPlanPlanner>();
builder.Services.AddScoped<DevelopmentDemoSeeder>();
var initialHosted = !builder.Environment.IsDevelopment()
    ? builder.Configuration.GetSection("Echoa:HostedAuth").Get<HostedAuthOptions>() ?? new()
    : null;
var requireConfirmedEmail = builder.Environment.IsDevelopment()
    || initialHosted is not { Enabled: true, RequireConfirmedEmail: false };
builder.Services.AddIdentityApiEndpoints<EchoaUser>(options =>
{
    options.SignIn.RequireConfirmedEmail = requireConfirmedEmail;
    options.User.RequireUniqueEmail = true;
    options.Password.RequiredLength = 8;
    options.Password.RequireDigit = true;
    options.Password.RequireUppercase = true;
    options.Password.RequireLowercase = true;
    options.Password.RequireNonAlphanumeric = false;
    options.Lockout.AllowedForNewUsers = true;
    options.Lockout.MaxFailedAccessAttempts = 5;
    options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
}).AddRoles<IdentityRole<Guid>>().AddEntityFrameworkStores<EchoaDbContext>();
builder.Services.AddEchoaAdminAuthorization();
builder.Services.ConfigureApplicationCookie(options =>
{
    options.Cookie.Name = "echoa.auth";
    options.Cookie.HttpOnly = true;
    options.Cookie.SameSite = SameSiteMode.Strict;
    options.Cookie.SecurePolicy = builder.Environment.IsDevelopment()
        ? CookieSecurePolicy.SameAsRequest
        : CookieSecurePolicy.Always;
    options.ExpireTimeSpan = TimeSpan.FromDays(7);
    options.SlidingExpiration = true;
});
builder.Services.AddAntiforgery(options =>
{
    options.HeaderName = "X-CSRF-TOKEN";
    if (!builder.Environment.IsDevelopment()) options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
});

if (!builder.Environment.IsDevelopment())
{
    if (initialHosted is { Enabled: true, PersistKeysInPostgres: true })
    {
        X509Certificate2 certificate;
        try
        {
            if (string.IsNullOrWhiteSpace(initialHosted.KeyCertificatePassword)) throw new FormatException();
            certificate = X509CertificateLoader.LoadPkcs12(
                Convert.FromBase64String(initialHosted.KeyCertificatePfxBase64),
                initialHosted.KeyCertificatePassword, X509KeyStorageFlags.EphemeralKeySet);
            using var rsa = certificate.GetRSAPrivateKey();
            if (rsa is null || rsa.KeySize < 2048 ||
                DateTime.UtcNow < certificate.NotBefore.ToUniversalTime() ||
                DateTime.UtcNow >= certificate.NotAfter.ToUniversalTime())
            {
                certificate.Dispose();
                throw new CryptographicException();
            }
        }
        catch (Exception error) when (error is FormatException or CryptographicException or ArgumentException)
        {
            throw new InvalidOperationException("Echoa requires a valid password-protected RSA certificate for its shared session keys.");
        }
        builder.Services.AddDataProtection()
            .PersistKeysToDbContext<EchoaDbContext>()
            .ProtectKeysWithCertificate(certificate);
        builder.Services.AddSingleton(certificate);
    }

    builder.Services.AddOptions<HostedAuthOptions>().BindConfiguration("Echoa:HostedAuth")
        .Validate(options => !options.Enabled || options.HasPublicOrigin(), "Echoa:HostedAuth:PublicOrigin must be an HTTPS origin.")
        .Validate(options => !options.Enabled || options.PersistKeysInPostgres || options.HasKeyDirectory(), "Echoa:HostedAuth:KeyDirectory must be an existing absolute path on a persistent volume.")
        .Validate(options => !options.Enabled || options.HasGatewaySecret(), "Echoa:HostedAuth:GatewaySecret must be configured.")
        .Validate(options => !options.Enabled || !options.RequireConfirmedEmail || options.HasSmtpSettings(), "Echoa:HostedAuth SMTP configuration is incomplete.")
        .ValidateOnStart();
    builder.Services.AddOptions<KeyManagementOptions>().Configure<IOptions<HostedAuthOptions>, ILoggerFactory>(
        (keys, hosted, logs) =>
        {
            if (hosted.Value.Enabled && !hosted.Value.PersistKeysInPostgres)
                keys.XmlRepository = new FileSystemXmlRepository(new DirectoryInfo(hosted.Value.KeyDirectory), logs);
        });
    builder.Services.AddOptions<DataProtectionOptions>().Configure<IOptions<HostedAuthOptions>>(
        (protection, hosted) =>
        {
            if (hosted.Value.Enabled) protection.ApplicationDiscriminator = "Echoa.Hosted";
        });
    builder.Services.AddSingleton<IEmailSender<EchoaUser>, HostedIdentityEmailSender>();
}

if (builder.Environment.IsDevelopment())
{
    builder.Services.AddSingleton<IEmailSender<EchoaUser>, DevelopmentFileEmailSender>();
    builder.Services.AddCors(options => options.AddPolicy("web-development", policy => policy
        .WithOrigins("http://localhost:3000", "https://localhost:3000")
        .AllowAnyHeader()
        .AllowAnyMethod()
        .AllowCredentials()));
}

var app = builder.Build();

var hostedSettings = !app.Environment.IsDevelopment()
    ? app.Services.GetRequiredService<IOptions<HostedAuthOptions>>().Value
    : null;
var hostedAuth = hostedSettings?.Enabled == true;
var hostedGatewayDigest = hostedSettings is { Enabled: true }
    ? SHA256.HashData(Encoding.UTF8.GetBytes(hostedSettings.GatewaySecret))
    : null;
if (hostedGatewayDigest is not null)
{
    app.Use(async (context, next) =>
    {
        var path = context.Request.Path.Value;
        if (path is not ("/api/v1/health/live" or "/api/v1/health/ready"))
        {
            var supplied = context.Request.Headers["X-Echoa-Gateway"];
            if (supplied.Count != 1 || supplied[0] is not { Length: >= 32 and <= 256 } secret ||
                !CryptographicOperations.FixedTimeEquals(hostedGatewayDigest, SHA256.HashData(Encoding.UTF8.GetBytes(secret))))
            {
                context.Response.StatusCode = StatusCodes.Status404NotFound;
                return;
            }
            var suppliedClientIp = context.Request.Headers[IdentityRateLimiting.ClientIpHeaderName];
            if (suppliedClientIp.Count == 1
                && IdentityRateLimiting.ParseCanonicalClientIp(suppliedClientIp[0]) is { } clientIp)
            {
                context.Items[IdentityRateLimiting.TrustedClientIpItemKey] = clientIp;
            }
            if (!context.Request.IsHttps)
            {
                context.Request.Scheme = Uri.UriSchemeHttps;
            }
        }
        await next();
    });
}

if (app.Environment.IsDevelopment() || builder.Configuration.GetValue<bool>("Echoa:OpenApi:Enabled"))
    app.MapOpenApi();

app.Use(async (context, next) =>
{
    if (context.Request.Path.StartsWithSegments("/api/v1"))
    {
        context.Response.OnStarting(() =>
        {
            context.Response.Headers.CacheControl = "private, no-store";
            return Task.CompletedTask;
        });
    }

    await next();
});

if (app.Environment.IsDevelopment())
{
    app.UseCors("web-development");
}

app.UseForwardedHeaders();
if (!app.Environment.IsDevelopment())
{
    app.UseHttpsRedirection();
}
app.UseAuthentication();
app.UseRateLimiter();
app.Use(async (context, next) =>
{
    var method = context.Request.Method;
    var isMutation = HttpMethods.IsPost(method) || HttpMethods.IsPut(method)
        || HttpMethods.IsPatch(method) || HttpMethods.IsDelete(method);
    var identityRoute = context.Request.Path.StartsWithSegments("/api/v1/auth", out var authPath);
    if (hostedAuth && identityRoute)
    {
        context.Response.Headers.CacheControl = "no-store";
        context.Response.Headers["Referrer-Policy"] = "no-referrer";
        // The browser uses first-party cookies. Do not expose unused bearer or Identity-management routes.
        var normalizedAuthPath = authPath.Value?.TrimEnd('/').ToLowerInvariant();
        if (normalizedAuthPath is not ("/csrf" or "/register" or "/login" or "/logout" or
            "/confirmemail" or "/resendconfirmationemail" or "/forgotpassword" or "/resetpassword"))
        {
            context.Response.StatusCode = StatusCodes.Status404NotFound;
            return;
        }
        if (!hostedSettings!.HasSmtpSettings() &&
            normalizedAuthPath is ("/confirmemail" or "/resendconfirmationemail" or "/forgotpassword" or "/resetpassword"))
        {
            context.Response.StatusCode = StatusCodes.Status503ServiceUnavailable;
            await context.Response.WriteAsJsonAsync(new { error = "email_delivery_not_configured" });
            return;
        }
        if (normalizedAuthPath == "/login" &&
            !(context.Request.Query.TryGetValue("useCookies", out var useCookies) &&
              useCookies.Count == 1 && bool.TryParse(useCookies[0], out var useCookie) && useCookie))
        {
            context.Response.StatusCode = StatusCodes.Status400BadRequest;
            return;
        }
    }
    if (isMutation && (identityRoute || context.Request.Cookies.ContainsKey("echoa.auth")))
    {
        try
        {
            await context.RequestServices.GetRequiredService<IAntiforgery>().ValidateRequestAsync(context);
        }
        catch (AntiforgeryValidationException)
        {
            context.Response.StatusCode = StatusCodes.Status400BadRequest;
            await context.Response.WriteAsJsonAsync(new { error = "invalid_csrf_token" });
            return;
        }
    }

    await next();
});
app.UseAuthorization();
if (app.Environment.IsDevelopment() || hostedAuth)
{
    app.MapGet("/api/v1/auth/csrf", (HttpContext context, IAntiforgery antiforgery) =>
    {
        context.Response.Headers.CacheControl = "no-store";
        var tokens = antiforgery.GetAndStoreTokens(context);
        return Results.Ok(new { requestToken = tokens.RequestToken });
    }).WithName("GetCsrfToken").WithTags("Authentication");
    var auth = app.MapGroup("/api/v1/auth").RequireRateLimiting("identity");
    auth.MapPost("/logout", async (SignInManager<EchoaUser> signIn) =>
    {
        await signIn.SignOutAsync();
        return Results.Ok();
    }).RequireAuthorization().WithName("LogoutLearner").WithTags("Authentication");
    auth.MapPost("/register", async (
        RegisterLearnerRequest request, UserManager<EchoaUser> users,
        IEmailSender<EchoaUser> emailSender, HttpRequest httpRequest) =>
    {
        var email = request.Email?.Trim();
        var displayName = request.DisplayName?.Trim();
        if (string.IsNullOrWhiteSpace(email) || email.Length > 256
            || string.IsNullOrWhiteSpace(displayName) || displayName.Length > 100
            || request.PreferredUiLanguage is not ("pt-BR" or "en-US"))
            return Results.ValidationProblem(new Dictionary<string, string[]>
            {
                ["profile"] = ["Informe e-mail válido, nome de 1 a 100 caracteres e idioma de interface suportado."]
            });

        var shouldSendConfirmation = app.Environment.IsDevelopment()
            || hostedSettings is { RequireConfirmedEmail: true }
            || hostedSettings?.HasSmtpSettings() == true;

        if (await users.FindByEmailAsync(email) is not null)
            return Results.Ok(new { emailConfirmationRequired = requireConfirmedEmail }); // keep duplicate-account responses indistinguishable

        var learner = new EchoaUser
        {
            UserName = email, Email = email, DisplayName = displayName,
            PreferredUiLanguage = request.PreferredUiLanguage, LearningLanguage = "en"
        };
        var result = await users.CreateAsync(learner, request.Password ?? string.Empty);
        if (!result.Succeeded)
            return Results.ValidationProblem(result.Errors.GroupBy(error => error.Code)
                .ToDictionary(group => group.Key, group => group.Select(error => error.Description).ToArray()));

        if (shouldSendConfirmation)
        {
            var code = await users.GenerateEmailConfirmationTokenAsync(learner);
            var encodedCode = Microsoft.AspNetCore.WebUtilities.WebEncoders.Base64UrlEncode(System.Text.Encoding.UTF8.GetBytes(code));
            var confirmationLink = Microsoft.AspNetCore.WebUtilities.QueryHelpers.AddQueryString(
                $"{httpRequest.Scheme}://{httpRequest.Host}/api/v1/auth/confirmEmail",
                new Dictionary<string, string?> { ["userId"] = learner.Id.ToString(), ["code"] = encodedCode });
            await emailSender.SendConfirmationLinkAsync(learner, email, confirmationLink);
        }
        return Results.Ok(new { emailConfirmationRequired = requireConfirmedEmail });
    }).WithOrder(-1).WithName("RegisterLearner").WithTags("Authentication");
    auth.MapIdentityApi<EchoaUser>();
}
app.MapGet("/api/v1/health/live", () => Results.Ok(new { status = "ok" }))
    .WithName("GetLiveness")
    .WithTags("Health");
app.MapGet("/api/v1/health/ready", async (EchoaDbContext db, CancellationToken cancellationToken) =>
{
    try
    {
        return await db.Database.CanConnectAsync(cancellationToken)
            ? Results.Ok(new { status = "ready" })
            : Results.StatusCode(StatusCodes.Status503ServiceUnavailable);
    }
    catch
    {
        return Results.StatusCode(StatusCodes.Status503ServiceUnavailable);
    }
}).WithName("GetReadiness").WithTags("Health");

app.MapGet("/api/v1/me", async (ClaimsPrincipal principal, UserManager<EchoaUser> users) =>
{
    var user = await users.GetUserAsync(principal);
    return user is null
        ? Results.NotFound()
        : Results.Ok(new { user.Id, user.DisplayName, user.PreferredUiLanguage, user.LearningLanguage, user.IsDemo });
}).RequireAuthorization().WithName("GetCurrentLearner").WithTags("Learner");

app.MapPatch("/api/v1/me", async (
    UpdateCurrentLearnerRequest request,
    ClaimsPrincipal principal,
    UserManager<EchoaUser> users) =>
{
    var displayName = request.DisplayName?.Trim();
    var language = request.PreferredUiLanguage?.Trim();
    if (string.IsNullOrWhiteSpace(displayName) || displayName.Length > 100)
        return Results.ValidationProblem(new Dictionary<string, string[]> { ["displayName"] = ["Informe um nome entre 1 e 100 caracteres."] });
    if (language is not ("pt-BR" or "en-US"))
        return Results.ValidationProblem(new Dictionary<string, string[]> { ["preferredUiLanguage"] = ["Idioma de interface inválido."] });

    var user = await users.GetUserAsync(principal);
    if (user is null) return Results.NotFound();
    user.DisplayName = displayName;
    user.PreferredUiLanguage = language;
    var result = await users.UpdateAsync(user);
    if (!result.Succeeded)
        return Results.Problem("Não foi possível salvar as preferências.", statusCode: StatusCodes.Status400BadRequest);
    return Results.Ok(new { user.DisplayName, user.PreferredUiLanguage, user.LearningLanguage });
}).RequireAuthorization().WithName("UpdateCurrentLearner").WithTags("Learner");

app.MapGet("/api/v1/me/export", async (
    ClaimsPrincipal principal, UserManager<EchoaUser> users, EchoaDbContext db, HttpContext context,
    CancellationToken cancellationToken) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null) return Results.NotFound();
    context.Response.Headers.CacheControl = "no-store";

    var export = new
    {
        schemaVersion = "1.0",
        exportedAt = DateTimeOffset.UtcNow,
        account = new { user.Id, user.Email, user.DisplayName, user.PreferredUiLanguage, user.LearningLanguage },
        learning = new
        {
            goal = await db.LearnerGoals.AsNoTracking().Where(item => item.LearnerId == user.Id)
                .Select(item => new { item.DailyMinutesTarget, item.WeeklyActiveDaysTarget, item.UpdatedAt })
                .SingleOrDefaultAsync(cancellationToken),
            attempts = await db.ActivityAttempts.AsNoTracking().Where(item => item.LearnerId == user.Id)
                .OrderBy(item => item.StartedAt)
                .Select(item => new { item.Id, item.LanguageCode, item.ActivityCode, item.ActivityVersion,
                    skill = item.Skill.ToString(), item.Difficulty, status = item.Status.ToString(),
                    item.Score, item.StartedAt, item.CompletedAt }).ToListAsync(cancellationToken),
            evidence = await db.LearningEvidence.AsNoTracking().Where(item => item.LearnerId == user.Id)
                .OrderBy(item => item.ObservedAt)
                .Select(item => new { item.Id, item.AttemptId, item.LanguageCode, skill = item.Skill.ToString(),
                    item.Difficulty, item.Score, item.ScoringVersion, item.ObservedAt }).ToListAsync(cancellationToken),
            skillEstimates = await db.SkillEstimates.AsNoTracking().Where(item => item.LearnerId == user.Id)
                .Select(item => new { item.LanguageCode, skill = item.Skill.ToString(), item.Value,
                    item.Confidence, item.EvidenceCount, item.AlgorithmVersion, item.UpdatedAt }).ToListAsync(cancellationToken),
            proficiencyEstimates = await db.ProficiencyEstimates.AsNoTracking().Where(item => item.LearnerId == user.Id)
                .Select(item => new { item.LanguageCode, item.Value, item.Confidence, item.AlgorithmVersion, item.UpdatedAt })
                .ToListAsync(cancellationToken),
            dailyPlan = await db.DailyPlanItems.AsNoTracking().Where(item => item.LearnerId == user.Id)
                .OrderBy(item => item.PlanDate).ThenBy(item => item.Position)
                .Select(item => new { item.PlanDate, item.Position, item.Title, item.Detail, item.ActivityCode,
                    item.DurationMinutes, status = item.Status.ToString(), item.StartedAt, item.CompletedAt })
                .ToListAsync(cancellationToken)
        },
        vocabulary = new
        {
            cards = await db.VocabularyReviewCards.AsNoTracking().Where(item => item.LearnerId == user.Id)
                .OrderBy(item => item.Term)
                .Select(item => new { item.Id, item.LanguageCode, item.Term, item.Meaning, item.IntervalDays,
                    item.EaseFactor, item.RepetitionCount, item.DueDate, item.LastReviewedAt }).ToListAsync(cancellationToken),
            reviews = await db.VocabularyReviewRecords.AsNoTracking().Where(item => item.LearnerId == user.Id)
                .OrderBy(item => item.ReviewedAt)
                .Select(item => new { item.CardId, item.Grade, item.IntervalDays, item.DueDate, item.ReviewedAt })
                .ToListAsync(cancellationToken)
        },
        gamification = new
        {
            experience = await db.ExperienceLedger.AsNoTracking().Where(item => item.LearnerId == user.Id)
                .OrderBy(item => item.EarnedAt)
                .Select(item => new { item.Points, item.Rule, item.EarnedAt }).ToListAsync(cancellationToken),
            achievements = await db.AchievementAwards.AsNoTracking().Where(item => item.LearnerId == user.Id)
                .OrderBy(item => item.EarnedAt)
                .Select(item => new { item.AchievementCode, item.EarnedAt }).ToListAsync(cancellationToken)
        }
    };

    var bytes = JsonSerializer.SerializeToUtf8Bytes(export,
        new JsonSerializerOptions(JsonSerializerDefaults.Web) { WriteIndented = true });
    return Results.File(bytes, "application/json", $"echoa-data-export-{DateTime.UtcNow:yyyy-MM-dd}.json");
}).RequireAuthorization().WithName("ExportCurrentLearnerData").WithTags("Learner");

app.MapDelete("/api/v1/me", async (
    [FromBody] DeleteLearnerRequest request, ClaimsPrincipal principal, UserManager<EchoaUser> users,
    SignInManager<EchoaUser> signIn, EchoaDbContext db, CancellationToken cancellationToken) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null) return Results.NotFound();
    if (string.IsNullOrWhiteSpace(request.Password) || !await users.CheckPasswordAsync(user, request.Password))
        return Results.ValidationProblem(new Dictionary<string, string[]> { ["password"] = ["A senha está incorreta."] });

    await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
    db.ActivityAnswers.RemoveRange(await db.ActivityAnswers.Where(item => item.LearnerId == user.Id).ToListAsync(cancellationToken));
    db.LearningEvidence.RemoveRange(await db.LearningEvidence.Where(item => item.LearnerId == user.Id).ToListAsync(cancellationToken));
    db.ExperienceLedger.RemoveRange(await db.ExperienceLedger.Where(item => item.LearnerId == user.Id).ToListAsync(cancellationToken));
    db.LearnerGoals.RemoveRange(await db.LearnerGoals.Where(item => item.LearnerId == user.Id).ToListAsync(cancellationToken));
    db.AchievementAwards.RemoveRange(await db.AchievementAwards.Where(item => item.LearnerId == user.Id).ToListAsync(cancellationToken));
    db.ActivityAttempts.RemoveRange(await db.ActivityAttempts.Where(item => item.LearnerId == user.Id).ToListAsync(cancellationToken));
    db.DailyPlanItems.RemoveRange(await db.DailyPlanItems.Where(item => item.LearnerId == user.Id).ToListAsync(cancellationToken));
    db.VocabularyReviewRecords.RemoveRange(await db.VocabularyReviewRecords.Where(item => item.LearnerId == user.Id).ToListAsync(cancellationToken));
    db.VocabularyReviewCards.RemoveRange(await db.VocabularyReviewCards.Where(item => item.LearnerId == user.Id).ToListAsync(cancellationToken));
    db.SkillEstimates.RemoveRange(await db.SkillEstimates.Where(item => item.LearnerId == user.Id).ToListAsync(cancellationToken));
    db.ProficiencyEstimates.RemoveRange(await db.ProficiencyEstimates.Where(item => item.LearnerId == user.Id).ToListAsync(cancellationToken));

    var deleted = await users.DeleteAsync(user);
    if (!deleted.Succeeded)
    {
        await transaction.RollbackAsync(cancellationToken);
        return Results.Problem("Não foi possível excluir a conta.", statusCode: StatusCodes.Status409Conflict);
    }
    await transaction.CommitAsync(cancellationToken);
    await signIn.SignOutAsync();
    return Results.NoContent();
}).RequireAuthorization().WithName("DeleteCurrentLearner").WithTags("Learner");

app.MapGet("/api/v1/goals", async (
    ClaimsPrincipal principal, UserManager<EchoaUser> users, EchoaDbContext db,
    CancellationToken cancellationToken) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null) return Results.NotFound();
    var today = DateOnly.FromDateTime(DateTime.UtcNow);
    var monday = StartOfWeek(today);
    var weekStart = new DateTimeOffset(monday.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc));
    var attempts = await db.ActivityAttempts.AsNoTracking()
        .Where(item => item.LearnerId == user.Id && item.Status == ActivityAttemptStatus.Completed
            && item.CompletedAt >= weekStart)
        .Select(item => new { item.StartedAt, CompletedAt = item.CompletedAt!.Value })
        .ToListAsync(cancellationToken);
    var reviewDates = await db.VocabularyReviewRecords.AsNoTracking()
        .Where(item => item.LearnerId == user.Id && item.ReviewedAt >= weekStart)
        .Select(item => item.ReviewedAt).ToListAsync(cancellationToken);
    var goal = await db.LearnerGoals.AsNoTracking().SingleOrDefaultAsync(item => item.LearnerId == user.Id, cancellationToken);
    var minutesToday = attempts.Where(item => DateOnly.FromDateTime(item.CompletedAt.UtcDateTime) == today)
        .Sum(item => Math.Clamp((int)Math.Round((item.CompletedAt - item.StartedAt).TotalMinutes), 0, 240));
    var activeDays = attempts.Select(item => DateOnly.FromDateTime(item.CompletedAt.UtcDateTime))
        .Concat(reviewDates.Select(item => DateOnly.FromDateTime(item.UtcDateTime)))
        .Distinct().ToHashSet();
    return Results.Ok(new
    {
        weekStartsAt = monday.ToString("yyyy-MM-dd"),
        dailyMinutesTarget = goal?.DailyMinutesTarget,
        weeklyActiveDaysTarget = goal?.WeeklyActiveDaysTarget,
        dailyMinutesCompleted = minutesToday,
        weeklyActiveDaysCompleted = activeDays.Count,
        activeDays = activeDays.Order().Select(day => day.ToString("yyyy-MM-dd"))
    });
}).RequireAuthorization().WithName("GetLearnerGoals").WithTags("LearningGoals");

app.MapPut("/api/v1/goals", async (
    SetLearningGoalRequest request, ClaimsPrincipal principal, UserManager<EchoaUser> users,
    EchoaDbContext db, CancellationToken cancellationToken) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null) return Results.NotFound();
    if (request.DailyMinutesTarget is < 5 or > 240 || request.DailyMinutesTarget % 5 != 0
        || request.WeeklyActiveDaysTarget is < 1 or > 7)
        return Results.ValidationProblem(new Dictionary<string, string[]> { ["goal"] = ["Escolha de 5 a 240 minutos (intervalos de 5) e de 1 a 7 dias por semana."] });
    var goal = await db.LearnerGoals.SingleOrDefaultAsync(item => item.LearnerId == user.Id, cancellationToken);
    if (goal is null)
        db.LearnerGoals.Add(LearnerGoal.Create(user.Id, request.DailyMinutesTarget,
            request.WeeklyActiveDaysTarget, DateTimeOffset.UtcNow));
    else
        goal.Update(request.DailyMinutesTarget, request.WeeklyActiveDaysTarget, DateTimeOffset.UtcNow);
    await db.SaveChangesAsync(cancellationToken);
    return Results.Ok(new { request.DailyMinutesTarget, request.WeeklyActiveDaysTarget });
}).RequireAuthorization().WithName("SetLearnerGoals").WithTags("LearningGoals");

app.MapGet("/api/v1/dashboard", async (
    ClaimsPrincipal principal,
    UserManager<EchoaUser> users,
    EchoaDbContext db,
    DailyPlanPlanner planPlanner,
    CancellationToken cancellationToken) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null) return Results.NotFound();

    var today = DateOnly.FromDateTime(DateTime.UtcNow);
    var estimates = await db.SkillEstimates.AsNoTracking()
        .Where(estimate => estimate.LearnerId == user.Id && estimate.LanguageCode == user.LearningLanguage)
        .ToListAsync(cancellationToken);
    var proficiency = await db.ProficiencyEstimates.AsNoTracking()
        .Where(estimate => estimate.LearnerId == user.Id && estimate.LanguageCode == user.LearningLanguage)
        .OrderByDescending(estimate => estimate.UpdatedAt)
        .Select(estimate => new { estimate.Value, estimate.Confidence, estimate.UpdatedAt })
        .FirstOrDefaultAsync(cancellationToken);
    var items = await db.DailyPlanItems.AsNoTracking()
        .Where(item => item.LearnerId == user.Id && item.PlanDate == today)
        .OrderBy(item => item.Position)
        .ToListAsync(cancellationToken);
    if (items.Count != 0 && !items.Any(item => item.Status is DailyPlanStatus.Available or DailyPlanStatus.InProgress)
        && items.FirstOrDefault(item => item.Status == DailyPlanStatus.Pending && item.ActivityCode != null) is { } lockedItem)
    {
        // Repair plans stalled by the previous completion flow. The status predicate
        // prevents a concurrent request from moving an item backward.
        await db.DailyPlanItems.Where(item => item.Id == lockedItem.Id && item.LearnerId == user.Id
                && item.Status == DailyPlanStatus.Pending)
            .ExecuteUpdateAsync(setters => setters.SetProperty(item => item.Status, DailyPlanStatus.Available), cancellationToken);
        items = await db.DailyPlanItems.AsNoTracking()
            .Where(item => item.LearnerId == user.Id && item.PlanDate == today)
            .OrderBy(item => item.Position)
            .ToListAsync(cancellationToken);
    }
    if (items.Count == 0)
    {
        var dailyMinutesTarget = await db.LearnerGoals.AsNoTracking()
            .Where(goal => goal.LearnerId == user.Id)
            .Select(goal => (int?)goal.DailyMinutesTarget)
            .SingleOrDefaultAsync(cancellationToken) ?? 60;
        var completedActivities = await db.ActivityAttempts.AsNoTracking()
            .Where(attempt => attempt.LearnerId == user.Id && attempt.LanguageCode == user.LearningLanguage
                && attempt.Status == ActivityAttemptStatus.Completed && attempt.CompletedAt != null)
            .GroupBy(attempt => new { attempt.ActivityCode, attempt.ActivityVersion })
            .Select(group => new CompletedPlanActivity(group.Key.ActivityCode, group.Key.ActivityVersion,
                group.Max(attempt => attempt.CompletedAt!.Value)))
            .ToListAsync(cancellationToken);
        var suggestions = planPlanner.Create(user.LearningLanguage, estimates, completedActivities, dailyMinutesTarget);
        db.DailyPlanItems.AddRange(suggestions.Select((suggestion, index) => DailyPlanItem.Create(
            user.Id, user.LearningLanguage, today, index, suggestion.Title, suggestion.Detail,
            suggestion.DurationMinutes, index == 0 ? DailyPlanStatus.Available : DailyPlanStatus.Pending,
            suggestion.ActivityCode)));
        try
        {
            await db.SaveChangesAsync(cancellationToken);
            items = await db.DailyPlanItems.AsNoTracking()
                .Where(item => item.LearnerId == user.Id && item.PlanDate == today)
                .OrderBy(item => item.Position).ToListAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            db.ChangeTracker.Clear();
            items = await db.DailyPlanItems.AsNoTracking()
                .Where(item => item.LearnerId == user.Id && item.PlanDate == today)
                .OrderBy(item => item.Position).ToListAsync(cancellationToken);
            if (items.Count == 0) throw;
        }
    }
    var totalXp = await db.ExperienceLedger.AsNoTracking()
        .Where(entry => entry.LearnerId == user.Id)
        .SumAsync(entry => (long?)entry.Points, cancellationToken) ?? 0L;
    var activityTimestamps = await db.ExperienceLedger.AsNoTracking()
        .Where(entry => entry.LearnerId == user.Id)
        .Select(entry => entry.EarnedAt)
        .ToListAsync(cancellationToken);
    var streakDays = GamificationProgress.CurrentStreakDays(
        activityTimestamps.Select(timestamp => DateOnly.FromDateTime(timestamp.UtcDateTime)), today);
    var competencies = Enum.GetValues<LearningSkill>().Select(skill =>
    {
        var estimate = estimates.Where(item => item.Skill == skill).OrderByDescending(item => item.UpdatedAt).FirstOrDefault();
        return new { skill = skill.ToString(), value = estimate?.Value, confidence = estimate?.Confidence };
    });

    return Results.Ok(new
    {
        isDemo = user.IsDemo,
        learner = new { user.DisplayName, user.PreferredUiLanguage, user.LearningLanguage },
        planDate = today.ToString("yyyy-MM-dd"),
        fluencyScore = proficiency?.Value,
        fluencyConfidence = proficiency?.Confidence,
        fluencyUpdatedAt = proficiency?.UpdatedAt,
        totalXp,
        gameLevel = ExperienceLedgerEntry.LevelForTotalXp(totalXp),
        streakDays,
        competencies,
        dailyPlan = items.Select(item => new
        {
            item.Id, item.Position, item.Title, item.Detail, item.ActivityCode, item.DurationMinutes,
            status = item.Status.ToString(), item.StartedAt, item.CompletedAt
        })
    });
}).RequireAuthorization().WithName("GetLearnerDashboard").WithTags("Dashboard");

app.MapGet("/api/v1/study-plan/week", async (
    ClaimsPrincipal principal, UserManager<EchoaUser> users, EchoaDbContext db,
    HttpContext httpContext, CancellationToken cancellationToken) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null) return Results.NotFound();

    var today = DateOnly.FromDateTime(DateTime.UtcNow);
    var monday = StartOfWeek(today);
    var nextMonday = monday.AddDays(7);
    var items = await db.DailyPlanItems.AsNoTracking()
        .Where(item => item.LearnerId == user.Id && item.LanguageCode == user.LearningLanguage
            && item.PlanDate >= monday && item.PlanDate < nextMonday && item.ActivityCode != null)
        .OrderBy(item => item.PlanDate).ThenBy(item => item.Position)
        .Select(item => new
        {
            item.PlanDate, item.Id, item.Title, item.Detail, item.ActivityCode,
            item.DurationMinutes, Status = item.Status.ToString()
        })
        .ToListAsync(cancellationToken);
    var itemsByDate = items.ToLookup(item => item.PlanDate);

    httpContext.Response.Headers.CacheControl = "private, no-store";
    return Results.Ok(new
    {
        today,
        days = Enumerable.Range(0, 7).Select(offset =>
        {
            var date = monday.AddDays(offset);
            return new
            {
                date,
                activities = itemsByDate[date].Select(item => new
                {
                    item.Id, item.Title, item.Detail, item.ActivityCode, item.DurationMinutes, item.Status
                })
            };
        })
    });
}).RequireAuthorization().WithName("GetLearnerStudyWeek").WithTags("LearningPlans");

app.MapGet("/api/v1/achievements", async (
    ClaimsPrincipal principal, UserManager<EchoaUser> users, EchoaDbContext db,
    CancellationToken cancellationToken) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null) return Results.NotFound();
    var awards = await db.AchievementAwards.AsNoTracking()
        .Where(award => award.LearnerId == user.Id)
        .ToDictionaryAsync(award => award.AchievementCode, award => award.EarnedAt, cancellationToken);
    return Results.Ok(AchievementCatalog.All.Select(definition => new
    {
        definition.Code, definition.Name, definition.Description,
        earnedAt = awards.TryGetValue(definition.Code, out var earnedAt) ? (DateTimeOffset?)earnedAt : null
    }));
}).RequireAuthorization().WithName("GetLearnerAchievements").WithTags("Gamification");

app.MapGet("/api/v1/progress", async (
    ClaimsPrincipal principal, UserManager<EchoaUser> users,
    EchoaDbContext db, CancellationToken cancellationToken) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null) return Results.NotFound();

    var now = DateTimeOffset.UtcNow;
    var today = DateOnly.FromDateTime(now.UtcDateTime);
    var currentWeekStart = today.AddDays(-(((int)today.DayOfWeek + 6) % 7));
    var firstWeekStart = currentWeekStart.AddDays(-49);
    var cutoff = new DateTimeOffset(firstWeekStart.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc));
    var estimates = await db.SkillEstimates.AsNoTracking()
        .Where(item => item.LearnerId == user.Id && item.LanguageCode == user.LearningLanguage)
        .OrderByDescending(item => item.UpdatedAt)
        .ToListAsync(cancellationToken);
    var evidencePage = await db.LearningEvidence.AsNoTracking()
        .Where(item => item.LearnerId == user.Id && item.LanguageCode == user.LearningLanguage
            && item.ObservedAt >= cutoff)
        .OrderByDescending(item => item.ObservedAt)
        .Select(item => new { item.Skill, item.Difficulty, item.Score, item.ObservedAt })
        .Take(501)
        .ToListAsync(cancellationToken);
    var historyCapped = evidencePage.Count > 500;
    var evidence = evidencePage.Take(500).ToList();

    var weeks = Enumerable.Range(0, 8).Select(index => new
    {
        weekStart = firstWeekStart.AddDays(index * 7).ToString("yyyy-MM-dd"),
        activities = 0
    }).ToArray();
    var weeklyCounts = evidence.GroupBy(item =>
    {
        var date = DateOnly.FromDateTime(item.ObservedAt.UtcDateTime);
        return date.AddDays(-(((int)date.DayOfWeek + 6) % 7));
    }).ToDictionary(group => group.Key, group => group.Count());
    var activityHistory = weeks.Select(week =>
    {
        var start = DateOnly.ParseExact(week.weekStart, "yyyy-MM-dd");
        return new { weekStart = week.weekStart, activities = weeklyCounts.GetValueOrDefault(start) };
    });
    var latestEstimateBySkill = Enum.GetValues<LearningSkill>().Select(skill =>
    {
        var estimate = estimates.FirstOrDefault(item => item.Skill == skill);
        return new
        {
            skill = skill.ToString(),
            value = estimate?.Value,
            confidence = estimate?.Confidence,
            evidenceCount = estimate?.EvidenceCount ?? 0,
            updatedAt = estimate?.UpdatedAt
        };
    });

    return Results.Ok(new
    {
        language = user.LearningLanguage,
        windowStart = firstWeekStart.ToString("yyyy-MM-dd"),
        generatedAt = now,
        totalActivities = evidence.Count,
        historyCapped,
        skills = latestEstimateBySkill,
        weeklyActivity = activityHistory,
        recentEvidence = evidence.Take(12).Select(item => new
        {
            skill = item.Skill.ToString(), item.Difficulty, correct = item.Score >= 0.75m, item.ObservedAt
        })
    });
}).RequireAuthorization().WithName("GetLearnerProgress").WithTags("Progress");

app.MapPost("/api/v1/vocabulary/cards", async (
    CreateVocabularyCardRequest request,
    ClaimsPrincipal principal,
    UserManager<EchoaUser> users,
    EchoaDbContext db,
    CancellationToken cancellationToken) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null) return Results.NotFound();
    VocabularyReviewCard card;
    try
    {
        card = VocabularyReviewCard.Create(user.Id, user.LearningLanguage, request.Term, request.Meaning,
            DateOnly.FromDateTime(DateTime.UtcNow));
    }
    catch (ArgumentException)
    {
        return Results.BadRequest(new { error = "invalid_vocabulary_card" });
    }

    var duplicate = await db.VocabularyReviewCards.AnyAsync(existing => existing.LearnerId == user.Id
        && existing.LanguageCode == card.LanguageCode && existing.NormalizedTerm == card.NormalizedTerm,
        cancellationToken);
    if (duplicate) return Results.Conflict(new { error = "vocabulary_card_exists" });
    db.VocabularyReviewCards.Add(card);
    await db.SaveChangesAsync(cancellationToken);
    return Results.Created($"/api/v1/vocabulary/cards/{card.Id}", new
    {
        card.Id, card.LanguageCode, card.Term, card.Meaning, card.DueDate,
        card.IntervalDays, card.EaseFactor, card.RepetitionCount
    });
}).RequireAuthorization().WithName("CreateVocabularyCard").WithTags("Vocabulary");

app.MapGet("/api/v1/vocabulary/reviews", async (
    DateOnly? dueBefore,
    int? limit,
    ClaimsPrincipal principal,
    UserManager<EchoaUser> users,
    EchoaDbContext db,
    CancellationToken cancellationToken) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null) return Results.NotFound();
    var today = DateOnly.FromDateTime(DateTime.UtcNow);
    var cutoff = dueBefore ?? today;
    var take = limit ?? 50;
    if (take is < 1 or > 100 || cutoff < today || cutoff > today.AddDays(365))
        return Results.BadRequest(new { error = "invalid_review_queue_range" });

    var cards = await db.VocabularyReviewCards.AsNoTracking()
        .Where(card => card.LearnerId == user.Id && card.LanguageCode == user.LearningLanguage && card.DueDate <= cutoff)
        .OrderBy(card => card.DueDate).ThenBy(card => card.Term)
        .Take(take)
        .Select(card => new
        {
            card.Id, card.Term, card.Meaning, card.DueDate, card.IntervalDays,
            card.RepetitionCount, card.EaseFactor
        })
        .ToListAsync(cancellationToken);
    return Results.Ok(new { dueBefore = cutoff.ToString("yyyy-MM-dd"), cards });
}).RequireAuthorization().WithName("GetVocabularyReviewQueue").WithTags("Vocabulary");

app.MapPost("/api/v1/vocabulary/cards/{cardId:guid}/review", async (
    Guid cardId,
    ReviewVocabularyCardRequest request,
    HttpRequest httpRequest,
    ClaimsPrincipal principal,
    UserManager<EchoaUser> users,
    EchoaDbContext db,
    CancellationToken cancellationToken) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null) return Results.NotFound();
    var key = httpRequest.Headers["Idempotency-Key"].ToString();
    if (key.Length is < 1 or > 100 || key.Any(character =>
        !char.IsAsciiLetterOrDigit(character) && character is not ('.' or '_' or ':' or '-')))
        return Results.BadRequest(new { error = "valid_idempotency_key_required" });
    if (request.Grade is < 0 or > 5) return Results.BadRequest(new { error = "grade_must_be_0_to_5" });

    var prior = await db.VocabularyReviewRecords.AsNoTracking()
        .SingleOrDefaultAsync(record => record.LearnerId == user.Id && record.IdempotencyKey == key, cancellationToken);
    if (prior is not null)
        return prior.CardId == cardId && prior.Grade == request.Grade
            ? Results.Ok(new { prior.CardId, prior.Grade, prior.DueDate, prior.IntervalDays, replayed = true })
            : Results.Conflict(new { error = "idempotency_key_reused" });

    var card = await db.VocabularyReviewCards.SingleOrDefaultAsync(
        item => item.Id == cardId && item.LearnerId == user.Id && item.LanguageCode == user.LearningLanguage,
        cancellationToken);
    if (card is null) return Results.NotFound();
    if (card.DueDate > DateOnly.FromDateTime(DateTime.UtcNow))
        return Results.Conflict(new { error = "vocabulary_card_not_due" });

    var reviewedAt = DateTimeOffset.UtcNow;
    try { card.Review(request.Grade, reviewedAt); }
    catch (ArgumentOutOfRangeException) { return Results.BadRequest(new { error = "grade_must_be_0_to_5" }); }
    var record = VocabularyReviewRecord.Create(user.Id, card, key, request.Grade);
    db.VocabularyReviewRecords.Add(record);
    try
    {
        await db.SaveChangesAsync(cancellationToken);
    }
    catch (DbUpdateException)
    {
        db.ChangeTracker.Clear();
        var concurrent = await db.VocabularyReviewRecords.AsNoTracking().SingleOrDefaultAsync(
            item => item.LearnerId == user.Id && item.IdempotencyKey == key, cancellationToken);
        if (concurrent is not null && concurrent.CardId == cardId && concurrent.Grade == request.Grade)
            return Results.Ok(new { concurrent.CardId, concurrent.Grade, concurrent.DueDate, concurrent.IntervalDays, replayed = true });
        return Results.Conflict(new { error = "review_conflict" });
    }
    return Results.Ok(new { record.CardId, record.Grade, record.DueDate, record.IntervalDays, replayed = false });
}).RequireAuthorization().WithName("ReviewVocabularyCard").WithTags("Vocabulary");

app.MapPost("/api/v1/tutor/reply", async (
    TutorRequest request,
    ClaimsPrincipal principal,
    UserManager<EchoaUser> users,
    EchoaDbContext db,
    ITutorTextProvider tutor,
    IDataProtectionProvider dataProtection,
    HttpContext httpContext,
    CancellationToken cancellationToken) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null) return Results.NotFound();
    httpContext.Response.Headers.CacheControl = "private, no-store";
    var stateProtector = dataProtection.CreateProtector("Echoa.Tutor.Dialogue.v1").ToTimeLimitedDataProtector();
    if (request.ScenarioId is not null && (request.Turn != 0 || request.StateToken is not null))
    {
        if (string.IsNullOrWhiteSpace(request.StateToken) || request.StateToken.Length > 4096)
            return Results.BadRequest(new { error = "dialogue_step_invalid" });
        try
        {
            var state = stateProtector.Unprotect(request.StateToken, out _).Split('|', 2);
            if (state.Length != 2
                || !string.Equals(state[0], request.ScenarioId, StringComparison.Ordinal)
                || !int.TryParse(state[1], out var expectedTurn)
                || expectedTurn != request.Turn)
                return Results.BadRequest(new { error = "dialogue_step_invalid" });
        }
        catch (System.Security.Cryptography.CryptographicException)
        {
            return Results.BadRequest(new { error = "dialogue_step_invalid" });
        }
    }
    try
    {
        var genericReply = tutor.Reply(user.LearningLanguage, request.Message, request.ScenarioId, request.Turn);
        var reply = genericReply;
        TutorLearnerContext? learnerContext = null;
        if (request.IncludeMyProgress && reply.Mode != "synthetic-local-safety")
        {
            var focusSkill = await db.SkillEstimates.AsNoTracking()
                .Where(item => item.LearnerId == user.Id && item.LanguageCode == user.LearningLanguage
                    && item.AlgorithmVersion == AdaptiveSkillEstimator.AlgorithmVersion && item.EvidenceCount >= 3)
                .OrderBy(item => item.Value).ThenByDescending(item => item.Confidence)
                .Select(item => (LearningSkill?)item.Skill).FirstOrDefaultAsync(cancellationToken);
            var goal = await db.LearnerGoals.AsNoTracking().Where(item => item.LearnerId == user.Id)
                .Select(item => new { item.DailyMinutesTarget, item.WeeklyActiveDaysTarget })
                .SingleOrDefaultAsync(cancellationToken);
            var recentMisses = await (
                from evidence in db.LearningEvidence.AsNoTracking()
                join attempt in db.ActivityAttempts.AsNoTracking()
                    on evidence.AttemptId equals attempt.Id
                where evidence.LearnerId == user.Id
                    && attempt.LearnerId == user.Id
                    && evidence.LanguageCode == user.LearningLanguage
                    && attempt.LanguageCode == user.LearningLanguage
                    && evidence.Score < 0.5m
                    && evidence.ObservedAt >= DateTimeOffset.UtcNow.AddDays(-90)
                group evidence by new { attempt.ActivityCode, attempt.ActivityVersion, evidence.Skill } into activityVersion
                orderby activityVersion.Max(item => item.ObservedAt) descending
                select new
                {
                    activityVersion.Key.Skill,
                    LastObservedAt = activityVersion.Max(item => item.ObservedAt)
                })
                .Take(24)
                .ToListAsync(cancellationToken);
            var recurrentDifficulty = recentMisses.GroupBy(item => item.Skill)
                .Select(group => new { Skill = group.Key, Count = group.Count() })
                .OrderByDescending(group => group.Count).ThenBy(group => group.Skill)
                .FirstOrDefault();
            var recalledVocabularyCount = await db.VocabularyReviewCards.AsNoTracking()
                .CountAsync(item => item.LearnerId == user.Id && item.LanguageCode == user.LearningLanguage
                    && item.RepetitionCount >= 2, cancellationToken);

            learnerContext = new TutorLearnerContext(focusSkill, recurrentDifficulty?.Skill,
                recurrentDifficulty?.Count ?? 0, goal?.DailyMinutesTarget, goal?.WeeklyActiveDaysTarget,
                recalledVocabularyCount);
            reply = tutor.Reply(user.LearningLanguage, request.Message, request.ScenarioId, request.Turn, learnerContext);
        }

        var personalized = learnerContext?.HasPersonalizableSignal == true
            && reply.Mode != "synthetic-local-safety"
            && !string.Equals(reply.Text, genericReply.Text, StringComparison.Ordinal);
        var stateToken = reply.ScenarioId is not null && reply.NextTurn is not null
            ? stateProtector.Protect($"{reply.ScenarioId}|{reply.NextTurn}", TimeSpan.FromMinutes(20))
            : null;
        return Results.Ok(new { reply.Text, reply.Mode, reply.ConversationPersisted, reply.ScenarioId, reply.NextTurn,
            reply.Completed, stateToken, personalized });
    }
    catch (ArgumentException)
    {
        return Results.BadRequest(new { error = "message_must_contain_1_to_1000_characters" });
    }
}).RequireAuthorization().WithName("ReplyWithLocalTutor").WithTags("Tutor");

app.MapGet("/api/v1/activities", async (
    ClaimsPrincipal principal, UserManager<EchoaUser> users, LearningActivityCatalog catalog) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null) return Results.NotFound();
    return Results.Ok(catalog.GetPublished(user.LearningLanguage).Select(activity => new
    {
        activity.Code, activity.Version, skill = activity.Skill.ToString(), activity.Difficulty,
        activity.Title, activity.Introduction, activity.Question, activity.PracticeOnly
    }));
}).RequireAuthorization().WithName("GetActivities").WithTags("Activities");

app.MapGet("/api/v1/speaking/history", async (
    ClaimsPrincipal principal, UserManager<EchoaUser> users, EchoaDbContext db,
    LearningActivityCatalog catalog, HttpContext httpContext, CancellationToken cancellationToken) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null) return Results.NotFound();
    var sessions = await db.ActivityAttempts.AsNoTracking()
        .Where(item => item.LearnerId == user.Id && item.Skill == LearningSkill.Speaking
            && item.Status == ActivityAttemptStatus.Completed && item.Score == null)
        .OrderByDescending(item => item.CompletedAt)
        .ThenBy(item => item.Id)
        .Take(20)
        .Select(item => new { item.Id, item.LanguageCode, item.ActivityCode, item.StartedAt, item.CompletedAt })
        .ToListAsync(cancellationToken);
    httpContext.Response.Headers.CacheControl = "private, no-store";
    return Results.Ok(sessions.Select(item => new
    {
        item.Id, item.ActivityCode, item.StartedAt, item.CompletedAt,
        Title = catalog.Find(item.LanguageCode, item.ActivityCode)?.Title
    }));
}).RequireAuthorization().WithName("GetSpeakingPracticeHistory").WithTags("Speaking");

app.MapGet("/api/v1/activities/{activityCode}", async (
    string activityCode, ClaimsPrincipal principal, UserManager<EchoaUser> users,
    LearningActivityCatalog catalog) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null) return Results.NotFound();
    var activity = catalog.Find(user.LearningLanguage, activityCode);
    return activity is null ? Results.NotFound() : Results.Ok(new
    {
        activity.Code, activity.Version, skill = activity.Skill.ToString(), activity.Difficulty,
        activity.Title, activity.Introduction, activity.Question, activity.AudioText, activity.PracticeOnly
    });
}).RequireAuthorization().WithName("GetActivity").WithTags("Activities");

app.MapGet("/api/v1/music/catalog", async (
    ClaimsPrincipal principal, UserManager<EchoaUser> users, OriginalMusicCatalog catalog) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null) return Results.NotFound();
    return Results.Ok(catalog.GetTracks(user.LearningLanguage).Select(track => new
    {
        track.Code, track.Title, track.Artist, track.Description, track.TempoBpm,
        audio = "browser-generated-original-demo", rights = track.Rights
    }));
}).RequireAuthorization().WithName("GetMusicCatalog").WithTags("Music");

app.MapGet("/api/v1/music/tracks/{trackCode}", async (
    string trackCode, ClaimsPrincipal principal, UserManager<EchoaUser> users,
    OriginalMusicCatalog catalog, LearningActivityCatalog activities) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null) return Results.NotFound();
    var track = catalog.Find(user.LearningLanguage, trackCode);
    if (track is null) return Results.NotFound();
    var activity = activities.Find(user.LearningLanguage, track.ActivityCode);
    if (activity is null) return Results.Problem("Music exercise is not configured.", statusCode: StatusCodes.Status500InternalServerError);
    return Results.Ok(new
    {
        track.Code, track.LanguageCode, track.Title, track.Artist, track.Description, track.TempoBpm,
        track.ActivityCode, activity.Version, activity.Skill, activity.Difficulty,
        exercise = new { activity.Question, track.GapWord, track.Choices },
        track.Lyrics, track.Vocabulary, track.Rights
    });
}).RequireAuthorization().WithName("GetOriginalMusicTrack").WithTags("Music");

app.MapPost("/api/v1/activities/{activityCode}/attempts", async (
    string activityCode, StartActivityAttemptRequest request, HttpRequest httpRequest,
    ClaimsPrincipal principal, UserManager<EchoaUser> users, EchoaDbContext db,
    LearningActivityCatalog catalog, CancellationToken cancellationToken) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null) return Results.NotFound();
    var key = httpRequest.Headers["Idempotency-Key"].ToString();
    if (key.Length is < 1 or > 100 || key.Any(character =>
        !char.IsAsciiLetterOrDigit(character) && character is not ('.' or '_' or ':' or '-')))
        return Results.BadRequest(new { error = "valid_idempotency_key_required" });

    var prior = await db.ActivityAttempts.AsNoTracking()
        .SingleOrDefaultAsync(attempt => attempt.LearnerId == user.Id && attempt.IdempotencyKey == key, cancellationToken);
    if (prior is not null)
        return prior.ActivityCode == activityCode && prior.DailyPlanItemId == request.DailyPlanItemId
            ? Results.Ok(new { attemptId = prior.Id, status = prior.Status.ToString(), prior.Score, replayed = true })
            : Results.Conflict(new { error = "idempotency_key_reused" });

    var activity = catalog.Find(user.LearningLanguage, activityCode);
    if (activity is null) return Results.NotFound();
    DailyPlanItem? planItem = null;
    if (request.DailyPlanItemId is Guid planItemId)
    {
        planItem = await db.DailyPlanItems.SingleOrDefaultAsync(
            item => item.Id == planItemId && item.LearnerId == user.Id && item.LanguageCode == user.LearningLanguage,
            cancellationToken);
        if (planItem is null || planItem.ActivityCode != activity.Code) return Results.NotFound();
        if (planItem.Status == DailyPlanStatus.Available) planItem.Start(DateTimeOffset.UtcNow);
        else if (planItem.Status != DailyPlanStatus.InProgress)
            return Results.Conflict(new { error = "plan_activity_not_available" });
        var activeAttempt = await db.ActivityAttempts.AsNoTracking()
            .SingleOrDefaultAsync(attempt => attempt.DailyPlanItemId == planItemId, cancellationToken);
        if (activeAttempt is not null)
            return Results.Conflict(new { error = "attempt_exists_for_plan_activity" });
    }

    var attempt = LearningActivityAttempt.Start(user.Id, user.LearningLanguage, activity.Code,
        activity.Version, activity.Skill, activity.Difficulty, request.DailyPlanItemId, key, DateTimeOffset.UtcNow);
    db.ActivityAttempts.Add(attempt);
    try { await db.SaveChangesAsync(cancellationToken); }
    catch (DbUpdateException)
    {
        db.ChangeTracker.Clear();
        var concurrent = await db.ActivityAttempts.AsNoTracking()
            .SingleOrDefaultAsync(item => item.LearnerId == user.Id && item.IdempotencyKey == key, cancellationToken);
        if (concurrent is not null && concurrent.ActivityCode == activity.Code
            && concurrent.DailyPlanItemId == request.DailyPlanItemId)
            return Results.Ok(new { attemptId = concurrent.Id, status = concurrent.Status.ToString(), concurrent.Score, replayed = true });
        return Results.Conflict(new { error = "attempt_conflict" });
    }
    return Results.Created($"/api/v1/attempts/{attempt.Id}",
        new { attemptId = attempt.Id, status = attempt.Status.ToString(), replayed = false });
}).RequireAuthorization().WithName("StartActivityAttempt").WithTags("Activities");

app.MapPut("/api/v1/attempts/{attemptId:guid}/answer", async (
    Guid attemptId, SubmitActivityAnswerRequest request, ClaimsPrincipal principal,
    UserManager<EchoaUser> users, EchoaDbContext db, LearningActivityCatalog catalog,
    CancellationToken cancellationToken) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null) return Results.NotFound();
    if (string.IsNullOrWhiteSpace(request.Answer) || request.Answer.Trim().Length > 500)
        return Results.BadRequest(new { error = "answer_must_contain_1_to_500_characters" });
    var attempt = await db.ActivityAttempts.SingleOrDefaultAsync(
        item => item.Id == attemptId && item.LearnerId == user.Id, cancellationToken);
    if (attempt is null) return Results.NotFound();
    var activity = catalog.Find(attempt.LanguageCode, attempt.ActivityCode);
    if (activity is null || activity.Version != attempt.ActivityVersion)
        return Results.StatusCode(StatusCodes.Status410Gone);
    if (activity.PracticeOnly)
        return Results.BadRequest(new { error = "speaking_practice_does_not_accept_text_answers" });
    var prior = await db.ActivityAnswers.AsNoTracking()
        .SingleOrDefaultAsync(answer => answer.AttemptId == attemptId && answer.LearnerId == user.Id, cancellationToken);
    if (prior is not null)
    {
        var priorEvaluation = catalog.EvaluationFor(activity, prior.IsCorrect);
        return Results.Ok(new { attemptId, prior.IsCorrect, feedback = priorEvaluation.Feedback, replayed = true });
    }
    if (attempt.Status != ActivityAttemptStatus.InProgress)
        return Results.Conflict(new { error = "attempt_not_in_progress" });

    ActivityEvaluation evaluation;
    try { evaluation = catalog.Evaluate(activity, request.Answer); }
    catch (ArgumentException) { return Results.BadRequest(new { error = "answer_must_contain_1_to_500_characters" }); }
    db.ActivityAnswers.Add(ActivityAnswerRecord.Create(attempt, evaluation.IsCorrect, DateTimeOffset.UtcNow));
    try { await db.SaveChangesAsync(cancellationToken); }
    catch (DbUpdateException)
    {
        db.ChangeTracker.Clear();
        var concurrent = await db.ActivityAnswers.AsNoTracking()
            .SingleOrDefaultAsync(answer => answer.AttemptId == attemptId && answer.LearnerId == user.Id, cancellationToken);
        if (concurrent is null) return Results.Conflict(new { error = "answer_conflict" });
        evaluation = catalog.EvaluationFor(activity, concurrent.IsCorrect);
        return Results.Ok(new { attemptId, concurrent.IsCorrect, feedback = evaluation.Feedback, replayed = true });
    }
    return Results.Ok(new { attemptId, evaluation.IsCorrect, feedback = evaluation.Feedback, replayed = false });
}).RequireAuthorization().WithName("SubmitActivityAnswer").WithTags("Activities");

app.MapPost("/api/v1/attempts/{attemptId:guid}/complete", async (
    Guid attemptId, ClaimsPrincipal principal, UserManager<EchoaUser> users,
    EchoaDbContext db, AdaptiveSkillEstimator estimator, LearningActivityCatalog catalog,
    CancellationToken cancellationToken) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null) return Results.NotFound();
    var attempt = await db.ActivityAttempts.SingleOrDefaultAsync(
        item => item.Id == attemptId && item.LearnerId == user.Id, cancellationToken);
    if (attempt is null) return Results.NotFound();
    var activity = catalog.Find(attempt.LanguageCode, attempt.ActivityCode);
    if (activity is null || activity.Version != attempt.ActivityVersion)
        return Results.StatusCode(StatusCodes.Status410Gone);
    if (attempt.Status == ActivityAttemptStatus.Completed)
    {
        var previousEvidence = await db.LearningEvidence.AsNoTracking()
            .SingleOrDefaultAsync(evidence => evidence.AttemptId == attemptId, cancellationToken);
        if (activity.PracticeOnly)
            return Results.Ok(new { attempt.Id, status = attempt.Status.ToString(), score = attempt.Score,
                xpAwarded = await db.ExperienceLedger.AsNoTracking().Where(entry => entry.AttemptId == attemptId).Select(entry => (int?)entry.Points).SingleOrDefaultAsync(cancellationToken), replayed = true, practiceOnly = true });
        return previousEvidence is null
            ? Results.Conflict(new { error = "completed_attempt_evidence_missing" })
            : Results.Ok(new { attempt.Id, status = attempt.Status.ToString(), score = previousEvidence.Score,
                xpAwarded = await db.ExperienceLedger.AsNoTracking().Where(entry => entry.AttemptId == attemptId).Select(entry => (int?)entry.Points).SingleOrDefaultAsync(cancellationToken), replayed = true });
    }
    var completedAt = DateTimeOffset.UtcNow;
    decimal? score = null;
    if (activity.PracticeOnly)
    {
        attempt.CompletePractice(completedAt);
    }
    else
    {
        var answer = await db.ActivityAnswers.SingleOrDefaultAsync(
            item => item.AttemptId == attemptId && item.LearnerId == user.Id, cancellationToken);
        if (answer is null) return Results.Conflict(new { error = "answer_required_before_completion" });
        score = answer.IsCorrect ? 1m : 0m;
        attempt.Complete(score.Value, completedAt);
    }
    if (!activity.PracticeOnly)
    {
        var newEvidence = LearningEvidence.FromCompletedAttempt(attempt, "deterministic-text-v1");
        db.LearningEvidence.Add(newEvidence);
        var observations = await (from evidence in db.LearningEvidence.AsNoTracking()
                                  join sourceAttempt in db.ActivityAttempts.AsNoTracking() on evidence.AttemptId equals sourceAttempt.Id
                                  where evidence.LearnerId == user.Id
                                      && evidence.LanguageCode == attempt.LanguageCode
                                      && evidence.Skill == attempt.Skill
                                  select new SkillEvidenceObservation(
                                      sourceAttempt.ActivityCode, sourceAttempt.ActivityVersion, evidence.Skill,
                                      evidence.Difficulty, evidence.Score, evidence.ObservedAt))
            .ToListAsync(cancellationToken);
        observations.Add(new SkillEvidenceObservation(
            attempt.ActivityCode, attempt.ActivityVersion, newEvidence.Skill,
            newEvidence.Difficulty, newEvidence.Score, newEvidence.ObservedAt));
        var currentEstimate = await db.SkillEstimates
            .Where(item => item.LearnerId == user.Id && item.LanguageCode == attempt.LanguageCode && item.Skill == attempt.Skill)
            .OrderByDescending(item => item.UpdatedAt)
            .FirstOrDefaultAsync(cancellationToken);
        var estimateUpdate = estimator.Update(attempt.Skill, currentEstimate?.Value, observations, completedAt);
        if (estimateUpdate is not null)
        {
            if (currentEstimate is null)
            {
                db.SkillEstimates.Add(SkillEstimate.Create(
                    user.Id, attempt.LanguageCode, attempt.Skill, estimateUpdate.Value, estimateUpdate.Confidence,
                    AdaptiveSkillEstimator.AlgorithmVersion, completedAt, estimateUpdate.EvidenceCount));
            }
            else
            {
                currentEstimate.ApplyEvidenceUpdate(estimateUpdate.Value, estimateUpdate.Confidence,
                    estimateUpdate.EvidenceCount, AdaptiveSkillEstimator.AlgorithmVersion, completedAt);
            }
        }
    }
    var xpAward = ExperienceLedgerEntry.ForCompletedAttempt(attempt);
    db.ExperienceLedger.Add(xpAward);
    var previousActivityDays = await db.ExperienceLedger.AsNoTracking()
        .Where(entry => entry.LearnerId == user.Id)
        .Select(entry => entry.EarnedAt).ToListAsync(cancellationToken);
    var streakDays = GamificationProgress.CurrentStreakDays(
        previousActivityDays.Append(xpAward.EarnedAt)
            .Select(timestamp => DateOnly.FromDateTime(timestamp.UtcDateTime)),
        DateOnly.FromDateTime(xpAward.EarnedAt.UtcDateTime));
    var currentXp = previousActivityDays.Count == 0 ? 0L : await db.ExperienceLedger.AsNoTracking()
        .Where(entry => entry.LearnerId == user.Id).SumAsync(entry => (long)entry.Points, cancellationToken);
    var completedActivities = previousActivityDays.Count + 1;
    var existingAchievementCodes = await db.AchievementAwards.AsNoTracking()
        .Where(award => award.LearnerId == user.Id).Select(award => award.AchievementCode).ToListAsync(cancellationToken);
    foreach (var code in AchievementCatalog.NewlyEarned(
        completedActivities, currentXp + xpAward.Points, streakDays).Except(existingAchievementCodes))
        db.AchievementAwards.Add(AchievementAward.Create(user.Id, code, completedAt));
    if (attempt.DailyPlanItemId is Guid planItemId)
    {
        var planItem = await db.DailyPlanItems.SingleAsync(
            item => item.Id == planItemId && item.LearnerId == user.Id, cancellationToken);
        if (planItem.Status != DailyPlanStatus.InProgress)
            return Results.Conflict(new { error = "plan_activity_not_in_progress" });
        planItem.Complete(completedAt);

        var nextPlanItem = await db.DailyPlanItems
            .Where(item => item.LearnerId == planItem.LearnerId && item.PlanDate == planItem.PlanDate
                && item.LanguageCode == planItem.LanguageCode && item.Position > planItem.Position
                && item.Status == DailyPlanStatus.Pending && item.ActivityCode != null)
            .OrderBy(item => item.Position)
            .FirstOrDefaultAsync(cancellationToken);
        nextPlanItem?.MakeAvailable();
    }
    try { await db.SaveChangesAsync(cancellationToken); }
    catch (DbUpdateException)
    {
        db.ChangeTracker.Clear();
        if (activity.PracticeOnly)
        {
            var completedPractice = await db.ActivityAttempts.AsNoTracking()
                .SingleOrDefaultAsync(item => item.Id == attemptId && item.LearnerId == user.Id
                    && item.Status == ActivityAttemptStatus.Completed, cancellationToken);
            if (completedPractice is not null)
                return Results.Ok(new { attemptId, status = completedPractice.Status.ToString(), score = completedPractice.Score,
                    xpAwarded = await db.ExperienceLedger.AsNoTracking().Where(entry => entry.AttemptId == attemptId).Select(entry => (int?)entry.Points).SingleOrDefaultAsync(cancellationToken), replayed = true, practiceOnly = true });
        }
        var concurrent = await db.LearningEvidence.AsNoTracking()
            .SingleOrDefaultAsync(item => item.AttemptId == attemptId && item.LearnerId == user.Id, cancellationToken);
        if (concurrent is null) return Results.Conflict(new { error = "attempt_completion_conflict" });
        var concurrentXp = await db.ExperienceLedger.AsNoTracking().Where(entry => entry.AttemptId == attemptId)
            .Select(entry => (int?)entry.Points).SingleOrDefaultAsync(cancellationToken);
        return Results.Ok(new { attemptId, status = ActivityAttemptStatus.Completed.ToString(), score = concurrent.Score, xpAwarded = concurrentXp, replayed = true });
    }
    return Results.Ok(new { attemptId, status = attempt.Status.ToString(), score, xpAwarded = xpAward.Points, replayed = false, practiceOnly = activity.PracticeOnly });
}).RequireAuthorization().WithName("CompleteActivityAttempt").WithTags("Activities");

if (app.Environment.IsDevelopment() && app.Configuration.GetValue<bool>("Echoa:SeedDemoData"))
{
    await using var scope = app.Services.CreateAsyncScope();
    await scope.ServiceProvider.GetRequiredService<DevelopmentDemoSeeder>().SeedAsync();
}

app.Run();

static DateOnly StartOfWeek(DateOnly date) => date.AddDays(-(((int)date.DayOfWeek + 6) % 7));

record UpdateCurrentLearnerRequest(string? DisplayName, string? PreferredUiLanguage);
record DeleteLearnerRequest(string? Password);
record SetLearningGoalRequest(int DailyMinutesTarget, int WeeklyActiveDaysTarget);
record RegisterLearnerRequest(string? Email, string? Password, string? DisplayName, string? PreferredUiLanguage);

public partial class Program;

public sealed class EchoaDatabaseOptions
{
    public string ConnectionString { get; set; } = string.Empty;
}
