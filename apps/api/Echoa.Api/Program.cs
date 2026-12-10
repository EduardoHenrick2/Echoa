using Echoa.Api;
using Echoa.Infrastructure.Persistence;
using Echoa.Infrastructure.Email;
using Echoa.Domain.Learning;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddOpenApi();
builder.Services.AddDbContext<EchoaDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("Echoa")));
builder.Services.AddScoped<DevelopmentDemoSeeder>();
builder.Services.AddIdentityApiEndpoints<EchoaUser>(options =>
{
    options.SignIn.RequireConfirmedEmail = true;
    options.User.RequireUniqueEmail = true;
    options.Password.RequiredLength = 12;
    options.Password.RequireDigit = true;
    options.Password.RequireUppercase = true;
    options.Password.RequireLowercase = true;
    options.Password.RequireNonAlphanumeric = false;
    options.Lockout.AllowedForNewUsers = true;
    options.Lockout.MaxFailedAccessAttempts = 5;
    options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
}).AddEntityFrameworkStores<EchoaDbContext>();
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
builder.Services.AddAntiforgery(options => options.HeaderName = "X-CSRF-TOKEN");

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

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.UseCors("web-development");
}

if (!app.Environment.IsDevelopment())
{
    app.UseHttpsRedirection();
}
app.UseAuthentication();
app.Use(async (context, next) =>
{
    var method = context.Request.Method;
    var isMutation = HttpMethods.IsPost(method) || HttpMethods.IsPut(method)
        || HttpMethods.IsPatch(method) || HttpMethods.IsDelete(method);
    var identityRoute = context.Request.Path.StartsWithSegments("/api/v1/auth");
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
app.MapControllers();
if (app.Environment.IsDevelopment())
{
    var auth = app.MapGroup("/api/v1/auth");
    auth.MapGet("/csrf", (HttpContext context, IAntiforgery antiforgery) =>
    {
        var tokens = antiforgery.GetAndStoreTokens(context);
        return Results.Ok(new { requestToken = tokens.RequestToken });
    }).WithName("GetCsrfToken").WithTags("Authentication");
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

app.MapGet("/api/v1/dashboard", async (
    ClaimsPrincipal principal,
    UserManager<EchoaUser> users,
    EchoaDbContext db,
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
    var competencies = Enum.GetValues<LearningSkill>().Select(skill =>
    {
        var estimate = estimates.SingleOrDefault(item => item.Skill == skill);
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
        competencies,
        dailyPlan = items.Select(item => new
        {
            item.Id, item.Position, item.Title, item.Detail, item.DurationMinutes,
            status = item.Status.ToString(), item.StartedAt, item.CompletedAt
        })
    });
}).RequireAuthorization().WithName("GetLearnerDashboard").WithTags("Dashboard");

app.MapPost("/api/v1/dashboard/activities/{activityId:guid}/start", async (
    Guid activityId,
    ClaimsPrincipal principal,
    UserManager<EchoaUser> users,
    EchoaDbContext db,
    CancellationToken cancellationToken) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null) return Results.NotFound();
    var item = await db.DailyPlanItems.SingleOrDefaultAsync(
        activity => activity.Id == activityId && activity.LearnerId == user.Id,
        cancellationToken);
    if (item is null) return Results.NotFound();

    try
    {
        item.Start(DateTimeOffset.UtcNow);
    }
    catch (InvalidOperationException)
    {
        return Results.Conflict(new { error = "activity_not_available" });
    }

    await db.SaveChangesAsync(cancellationToken);
    return Results.Ok(new { item.Id, status = item.Status.ToString(), item.StartedAt });
}).RequireAuthorization().WithName("StartDashboardActivity").WithTags("Dashboard");

app.MapPost("/api/v1/dashboard/activities/{activityId:guid}/complete", async (
    Guid activityId, ClaimsPrincipal principal, UserManager<EchoaUser> users,
    EchoaDbContext db, CancellationToken cancellationToken) =>
{
    var user = await users.GetUserAsync(principal);
    if (user is null) return Results.NotFound();
    var item = await db.DailyPlanItems.SingleOrDefaultAsync(
        activity => activity.Id == activityId && activity.LearnerId == user.Id, cancellationToken);
    if (item is null) return Results.NotFound();
    try { item.Complete(DateTimeOffset.UtcNow); }
    catch (InvalidOperationException) { return Results.Conflict(new { error = "activity_not_in_progress" }); }
    await db.SaveChangesAsync(cancellationToken);
    return Results.Ok(new { item.Id, status = item.Status.ToString(), item.CompletedAt });
}).RequireAuthorization().WithName("CompleteDashboardActivity").WithTags("Dashboard");

if (app.Environment.IsDevelopment() && app.Configuration.GetValue<bool>("Echoa:SeedDemoData"))
{
    await using var scope = app.Services.CreateAsyncScope();
    await scope.ServiceProvider.GetRequiredService<DevelopmentDemoSeeder>().SeedAsync();
}

app.Run();

public partial class Program;
