using System.Net;
using System.Net.Http.Json;
using System.Collections.Concurrent;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.TestHost;
using Microsoft.AspNetCore.WebUtilities;
using Echoa.Application.Estimation;
using Echoa.Domain.Learning;
using Echoa.Infrastructure.Persistence;
using Echoa.Api.Security;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;
using Npgsql;

namespace Echoa.Api.IntegrationTests;

public sealed class LearningApiOwnershipTests
{
    [Fact]
    public async Task IdentityAdminRole_IsServerManagedAndProducesRoleClaim()
    {
        await using var factory = new EchoaApiFactory(RequiredIsolatedTestConnectionString());
        await using var setup = factory.Services.CreateAsyncScope();
        var db = setup.ServiceProvider.GetRequiredService<EchoaDbContext>();
        await db.Database.EnsureDeletedAsync();
        await db.Database.MigrateAsync();

        var roles = setup.ServiceProvider.GetRequiredService<RoleManager<IdentityRole<Guid>>>();
        var roleResult = await roles.CreateAsync(new IdentityRole<Guid>(AdminAuthorization.Role));
        Assert.True(roleResult.Succeeded, string.Join(", ", roleResult.Errors.Select(error => error.Code)));

        var users = setup.ServiceProvider.GetRequiredService<UserManager<EchoaUser>>();
        var email = await CreateConfirmedLearnerAsync(setup.ServiceProvider, "admin-role-provisioning");
        var user = (await users.FindByEmailAsync(email))!;
        var assignment = await users.AddToRoleAsync(user, AdminAuthorization.Role);
        Assert.True(assignment.Succeeded, string.Join(", ", assignment.Errors.Select(error => error.Code)));

        var principalFactory = setup.ServiceProvider.GetRequiredService<IUserClaimsPrincipalFactory<EchoaUser>>();
        var principal = await principalFactory.CreateAsync(user);
        Assert.Contains(principal.Claims, claim => claim.Type == System.Security.Claims.ClaimTypes.Role
            && claim.Value == AdminAuthorization.Role);
        var authorization = setup.ServiceProvider.GetRequiredService<IAuthorizationService>();
        Assert.True((await authorization.AuthorizeAsync(principal, null, AdminAuthorization.Policy)).Succeeded);

        var revoke = await users.RemoveFromRoleAsync(user, AdminAuthorization.Role);
        Assert.True(revoke.Succeeded, string.Join(", ", revoke.Errors.Select(error => error.Code)));
        Assert.False((await authorization.AuthorizeAsync(principal, null, AdminAuthorization.Policy)).Succeeded);
        var revokedPrincipal = await principalFactory.CreateAsync(user);
        Assert.DoesNotContain(revokedPrincipal.Claims, claim => claim.Type == System.Security.Claims.ClaimTypes.Role
            && claim.Value == AdminAuthorization.Role);
    }

    [Fact]
    public void ApiStartup_RejectsMissingDatabaseConfiguration()
    {
        using var factory = new MissingDatabaseConfigurationFactory();

        var exception = Assert.Throws<OptionsValidationException>(() => factory.CreateClient());

        Assert.Contains("ConnectionStrings:Echoa", exception.Message);
    }

    [Theory]
    [InlineData(true, HttpStatusCode.OK)]
    [InlineData(false, HttpStatusCode.NotFound)]
    public async Task ProductionOpenApi_IsControlledByExplicitConfiguration(bool enabled, HttpStatusCode expectedStatus)
    {
        await using var factory = new OpenApiConfigurationFactory(enabled);
        using var client = factory.CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") });

        using var response = await client.GetAsync("/openapi/v1.json");

        Assert.Equal(expectedStatus, response.StatusCode);
        if (enabled)
        {
            var specification = await response.Content.ReadAsStringAsync();
            Assert.Contains("/api/v1/dashboard", specification, StringComparison.Ordinal);
        }
    }

    [Fact]
    public async Task HostedAuthDisabled_DoesNotPublishIdentityRoutes()
    {
        await using var factory = new OpenApiConfigurationFactory(false);
        using var client = factory.CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") });
        using var response = await client.GetAsync("/api/v1/auth/csrf");
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public void HostedAuthEnabled_RejectsMissingDeploymentConfiguration()
    {
        using var factory = new HostedAuthFactory("Host=127.0.0.1;Database=unused;Username=unused", "", configure: false);
        var exception = Assert.Throws<OptionsValidationException>(() => factory.CreateClient());
        Assert.Contains("PublicOrigin", exception.Message);
        Assert.Contains("KeyDirectory", exception.Message);
        Assert.Contains("GatewaySecret", exception.Message);
        Assert.Contains("SMTP", exception.Message);
    }

    [Fact]
    public void HostedConfirmation_UsesConfiguredOriginAndKeepsOnlyExpectedParameters()
    {
        var id = Guid.NewGuid();
        var link = Echoa.Api.HostedIdentityEmailSender.ConfirmationLink("https://echoa.example",
            $"http://untrusted-origin.invalid/api/v1/auth/confirmEmail?userId={id}&amp;code=a-b_c&amp;other=ignored");
        Assert.Equal($"https://echoa.example/api/echoa/auth/confirmEmail?userId={id}&code=a-b_c", link);
        Assert.Throws<InvalidOperationException>(() => Echoa.Api.HostedIdentityEmailSender.ConfirmationLink(
            "https://echoa.example", $"https://example.invalid/unrelated?userId={id}&code=wrong"));
        Assert.Throws<InvalidOperationException>(() => Echoa.Api.HostedIdentityEmailSender.ConfirmationLink(
            "https://echoa.example", $"https://example.invalid/api/v1/auth/confirmEmail?userId={id}&code=one&code=two"));
    }

    [Fact]
    public async Task HostedAuth_AllowsStartupWithoutSmtpWhenEmailConfirmationIsDisabled()
    {
        var keys = Directory.CreateTempSubdirectory("echoa-nosmtp-keys-");
        try
        {
            await using var factory = new HostedAuthFactory(
                "Host=127.0.0.1;Database=unused;Username=unused",
                keys.FullName,
                configure: true,
                requireConfirmedEmail: false,
                configureSmtp: false);
            var clientOptions = new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://echoa-api.example") };
            using var noGateway = factory.CreateClient(clientOptions);
            using var denied = await noGateway.GetAsync("/api/v1/auth/csrf");
            Assert.Equal(HttpStatusCode.NotFound, denied.StatusCode);

            using var client = factory.CreateClient(clientOptions);
            client.DefaultRequestHeaders.Add("X-Echoa-Gateway", HostedAuthFactory.TestGateway);
            using var csrfResponse = await client.GetAsync("/api/v1/auth/csrf");
            Assert.Equal(HttpStatusCode.OK, csrfResponse.StatusCode);
            Assert.True(csrfResponse.Headers.CacheControl?.NoStore);
            Assert.Contains(csrfResponse.Headers.GetValues("Set-Cookie"), cookie => cookie.Contains("secure", StringComparison.OrdinalIgnoreCase));
        }
        finally { keys.Delete(recursive: true); }
    }

    [Fact]
    public async Task HostedAuth_Returns503ForEmailDependentRoutesWhenSmtpIsNotConfigured()
    {
        var keys = Directory.CreateTempSubdirectory("echoa-nosmtp-routes-");
        try
        {
            await using var factory = new HostedAuthFactory(
                "Host=127.0.0.1;Database=unused;Username=unused",
                keys.FullName,
                configure: true,
                requireConfirmedEmail: false,
                configureSmtp: false);
            using var client = factory.CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://echoa-api.example") });
            client.DefaultRequestHeaders.Add("X-Echoa-Gateway", HostedAuthFactory.TestGateway);

            using var forgot = await client.PostAsJsonAsync("/api/v1/auth/forgotPassword", new { email = "learner@example.test" });
            Assert.Equal(HttpStatusCode.ServiceUnavailable, forgot.StatusCode);
            Assert.Contains("email_delivery_not_configured", await forgot.Content.ReadAsStringAsync(), StringComparison.Ordinal);

            using var reset = await client.PostAsJsonAsync("/api/v1/auth/resetPassword", new { email = "learner@example.test", resetCode = "code", newPassword = "Password1" });
            Assert.Equal(HttpStatusCode.ServiceUnavailable, reset.StatusCode);
            Assert.Contains("email_delivery_not_configured", await reset.Content.ReadAsStringAsync(), StringComparison.Ordinal);

            using var resend = await client.PostAsJsonAsync("/api/v1/auth/resendConfirmationEmail", new { email = "learner@example.test" });
            Assert.Equal(HttpStatusCode.ServiceUnavailable, resend.StatusCode);
            Assert.Contains("email_delivery_not_configured", await resend.Content.ReadAsStringAsync(), StringComparison.Ordinal);

            using var confirm = await client.GetAsync($"/api/v1/auth/confirmEmail?userId={Guid.NewGuid()}&code=abc");
            Assert.Equal(HttpStatusCode.ServiceUnavailable, confirm.StatusCode);
            Assert.Contains("email_delivery_not_configured", await confirm.Content.ReadAsStringAsync(), StringComparison.Ordinal);
        }
        finally { keys.Delete(recursive: true); }
    }

    [Fact]
    public async Task HostedAuth_AcceptsTlsTerminatedHttpRequestAfterGatewayVerification()
    {
        var keys = Directory.CreateTempSubdirectory("echoa-gateway-tls-keys-");
        try
        {
            await using var factory = new HostedAuthFactory(
                "Host=127.0.0.1;Database=unused;Username=unused",
                keys.FullName,
                configure: true,
                requireConfirmedEmail: false,
                configureSmtp: false);
            var clientOptions = new WebApplicationFactoryClientOptions { BaseAddress = new Uri("http://echoa-api.example") };
            using var noGateway = factory.CreateClient(clientOptions);
            using var denied = await noGateway.GetAsync("/api/v1/auth/csrf");
            Assert.Equal(HttpStatusCode.NotFound, denied.StatusCode);

            using var client = factory.CreateClient(clientOptions);
            client.DefaultRequestHeaders.Add("X-Echoa-Gateway", HostedAuthFactory.TestGateway);
            using var csrfResponse = await client.GetAsync("/api/v1/auth/csrf");
            Assert.Equal(HttpStatusCode.OK, csrfResponse.StatusCode);
            var cookies = csrfResponse.Headers.GetValues("Set-Cookie").ToArray();
            Assert.Contains(cookies, cookie => cookie.Contains("secure", StringComparison.OrdinalIgnoreCase));
            Assert.Contains(cookies, cookie => cookie.Contains("httponly", StringComparison.OrdinalIgnoreCase));
        }
        finally { keys.Delete(recursive: true); }
    }

    [Fact]
    public async Task HostedAuth_ExercisesCsrfRegistrationConfirmationCookiesRecoveryAndLogout()
    {
        var keys = Directory.CreateTempSubdirectory("echoa-integration-keys-");
        try
        {
            await using var factory = new HostedAuthFactory(RequiredIsolatedTestConnectionString(), keys.FullName);
            var clientOptions = new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://echoa-api.example") };
            using var client = factory.CreateClient(clientOptions);
            using var secondBrowser = factory.CreateClient(clientOptions);
            using var noGateway = factory.CreateClient(clientOptions);
            using var gatewayDenied = await noGateway.GetAsync("/api/v1/auth/csrf");
            Assert.Equal(HttpStatusCode.NotFound, gatewayDenied.StatusCode);
            using var health = await noGateway.GetAsync("/api/v1/health/live");
            Assert.Equal(HttpStatusCode.OK, health.StatusCode);
            client.DefaultRequestHeaders.Add("X-Echoa-Gateway", HostedAuthFactory.TestGateway);
            secondBrowser.DefaultRequestHeaders.Add("X-Echoa-Gateway", HostedAuthFactory.TestGateway);
            await using var scope = factory.Services.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<EchoaDbContext>();
            await db.Database.EnsureDeletedAsync();
            await db.Database.MigrateAsync();

            using var csrfResponse = await client.GetAsync("/api/v1/auth/csrf");
            Assert.Equal(HttpStatusCode.OK, csrfResponse.StatusCode);
            Assert.True(csrfResponse.Headers.CacheControl?.NoStore);
            Assert.Contains(csrfResponse.Headers.GetValues("Set-Cookie"), cookie => cookie.Contains("secure", StringComparison.OrdinalIgnoreCase));

            var email = $"hosted-{Guid.NewGuid():N}@integration.echoa.local";
            const string password = "HostedEchoaTest9Password";
            const string newPassword = "HostedEchoaChanged9Pass";
            var details = new { email, password, displayName = "Hosted learner", preferredUiLanguage = "pt-BR" };
            using var missingCsrf = await secondBrowser.PostAsJsonAsync("/api/v1/auth/register", details);
            Assert.Equal(HttpStatusCode.BadRequest, missingCsrf.StatusCode);
            using var register = await SendJsonAsync(client, HttpMethod.Post, "/api/v1/auth/register", details);
            Assert.Equal(HttpStatusCode.OK, register.StatusCode);
            using var duplicate = await SendJsonAsync(client, HttpMethod.Post, "/api/v1/auth/register", details);
            Assert.Equal(HttpStatusCode.OK, duplicate.StatusCode);
            Assert.Single(factory.EmailSender.Messages);
            using var preConfirm = await SendJsonAsync(client, HttpMethod.Post, "/api/v1/auth/login?useCookies=true", new { email, password });
            Assert.Equal(HttpStatusCode.Unauthorized, preConfirm.StatusCode);
            using var bearer = await SendJsonAsync(client, HttpMethod.Post, "/api/v1/auth/login", new { email, password });
            Assert.Equal(HttpStatusCode.BadRequest, bearer.StatusCode);

            using var resend = await SendJsonAsync(client, HttpMethod.Post, "/api/v1/auth/resendConfirmationEmail", new { email });
            Assert.Equal(HttpStatusCode.OK, resend.StatusCode);
            var confirmation = new Uri(factory.EmailSender.Messages.Last().LinkOrCode);
            Assert.Equal("echoa.example", confirmation.Host);
            Assert.Equal("/api/echoa/auth/confirmEmail", confirmation.AbsolutePath);
            using var confirmed = await client.GetAsync("/api/v1/auth/confirmEmail" + confirmation.Query);
            Assert.Equal(HttpStatusCode.OK, confirmed.StatusCode);
            Assert.Contains("no-referrer", confirmed.Headers.GetValues("Referrer-Policy"));

            using var login = await SendJsonAsync(client, HttpMethod.Post, "/api/v1/auth/login?useCookies=true", new { email, password });
            Assert.Equal(HttpStatusCode.OK, login.StatusCode);
            Assert.Contains(login.Headers.GetValues("Set-Cookie"), cookie =>
                cookie.StartsWith("echoa.auth=") && cookie.Contains("secure", StringComparison.OrdinalIgnoreCase) &&
                cookie.Contains("httponly", StringComparison.OrdinalIgnoreCase));
            using var ownAccount = await client.GetAsync("/api/v1/me");
            Assert.Equal(HttpStatusCode.OK, ownAccount.StatusCode);
            using var otherAccount = await secondBrowser.GetAsync("/api/v1/me");
            Assert.Equal(HttpStatusCode.Unauthorized, otherAccount.StatusCode);
            using var logout = await SendJsonAsync(client, HttpMethod.Post, "/api/v1/auth/logout", null);
            Assert.Equal(HttpStatusCode.OK, logout.StatusCode);
            using var afterLogout = await client.GetAsync("/api/v1/me");
            Assert.Equal(HttpStatusCode.Unauthorized, afterLogout.StatusCode);

            using var forgot = await SendJsonAsync(client, HttpMethod.Post, "/api/v1/auth/forgotPassword", new { email });
            Assert.Equal(HttpStatusCode.OK, forgot.StatusCode);
            var code = factory.EmailSender.Messages.Last().LinkOrCode;
            var count = factory.EmailSender.Messages.Count;
            using var unknown = await SendJsonAsync(client, HttpMethod.Post, "/api/v1/auth/forgotPassword", new { email = "missing@integration.echoa.local" });
            Assert.Equal(HttpStatusCode.OK, unknown.StatusCode);
            Assert.Equal(count, factory.EmailSender.Messages.Count);
            using var badReset = await SendJsonAsync(client, HttpMethod.Post, "/api/v1/auth/resetPassword", new { email, resetCode = "invalid", newPassword });
            Assert.Equal(HttpStatusCode.BadRequest, badReset.StatusCode);
            using var reset = await SendJsonAsync(client, HttpMethod.Post, "/api/v1/auth/resetPassword", new { email, resetCode = code, newPassword });
            Assert.Equal(HttpStatusCode.OK, reset.StatusCode);
            using var replay = await SendJsonAsync(client, HttpMethod.Post, "/api/v1/auth/resetPassword", new { email, resetCode = code, newPassword });
            Assert.Equal(HttpStatusCode.BadRequest, replay.StatusCode);
            using var oldLogin = await SendJsonAsync(client, HttpMethod.Post, "/api/v1/auth/login?useCookies=true", new { email, password });
            Assert.Equal(HttpStatusCode.Unauthorized, oldLogin.StatusCode);
            await LoginAsync(client, email, newPassword);
        }
        finally { keys.Delete(recursive: true); }
    }

    [Fact]
    public async Task DailyPlan_SelectsUnseenListeningAndMakesTheThirdIndependentEvidenceReachable()
    {
        await using var factory = new EchoaApiFactory(RequiredIsolatedTestConnectionString());
        using var learner = factory.CreateClient();
        using var otherLearner = factory.CreateClient();
        await using var setup = factory.Services.CreateAsyncScope();
        var db = setup.ServiceProvider.GetRequiredService<EchoaDbContext>();
        await db.Database.EnsureDeletedAsync();
        await db.Database.MigrateAsync();
        await LoginAsync(learner, await CreateConfirmedLearnerAsync(setup.ServiceProvider, "rotating-plan"));
        await LoginAsync(otherLearner, await CreateConfirmedLearnerAsync(setup.ServiceProvider, "fresh-plan"));
        await CompleteActivityAsync(learner, "listening-coffee-01", "black");
        await CompleteActivityAsync(learner, "listening-station-01", "outside the station");
        using var originalPractice = await SendJsonAsync(learner, HttpMethod.Post,
            "/api/v1/activities/speaking-repeat-01/attempts", new { dailyPlanItemId = (Guid?)null },
            idempotencyKey: "original-speaking");
        Assert.Equal(HttpStatusCode.Created, originalPractice.StatusCode);
        var originalAttempt = await originalPractice.Content.ReadFromJsonAsync<AttemptResponse>();
        Assert.NotNull(originalAttempt);
        using var originalCompletion = await SendJsonAsync(learner, HttpMethod.Post,
            $"/api/v1/attempts/{originalAttempt.AttemptId}/complete", body: null);
        Assert.Equal(HttpStatusCode.OK, originalCompletion.StatusCode);
        var before = await learner.GetFromJsonAsync<ProgressResponse>("/api/v1/progress");
        Assert.Null(before!.Skills.Single(skill => skill.Skill == "Listening").Value);

        var plan = (await learner.GetFromJsonAsync<DashboardResponse>("/api/v1/dashboard"))!.DailyPlan;
        var freshPlan = (await otherLearner.GetFromJsonAsync<DashboardResponse>("/api/v1/dashboard"))!.DailyPlan;
        Assert.Contains(plan, item => item.ActivityCode == "listening-workshop-01");
        Assert.DoesNotContain(plan, item => item.ActivityCode is "listening-coffee-01" or "listening-station-01");
        Assert.Equal("listening-coffee-01", freshPlan[0].ActivityCode);

        var answers = new Dictionary<string, string>
        {
            ["vocabulary-journey-01"] = "journey",
            ["grammar-simple-past-01"] = "went",
            ["reading-park-01"] = "by the river",
            ["writing-yesterday-01"] = "Yesterday, Maya baked a cake.",
            ["listening-workshop-01"] = "half past four"
        };
        foreach (var item in plan.Take(plan.Count - 1))
        {
            Assert.NotNull(item.ActivityCode);
            await CompleteActivityAsync(learner, item.ActivityCode, answers[item.ActivityCode], item.Id);
        }
        var speaking = plan[^1];
        Assert.Equal("speaking-cafe-01", speaking.ActivityCode);
        Assert.Equal("Pending", speaking.Status);
        var speakingPath = $"/api/v1/activities/{speaking.ActivityCode}/attempts";
        using var started = await SendJsonAsync(learner, HttpMethod.Post, speakingPath,
            new { dailyPlanItemId = speaking.Id }, idempotencyKey: $"plan-{speaking.Id}");
        Assert.Equal(HttpStatusCode.Created, started.StatusCode);
        var speakingAttempt = await started.Content.ReadFromJsonAsync<AttemptResponse>();
        Assert.NotNull(speakingAttempt);
        using var resumed = await SendJsonAsync(learner, HttpMethod.Post, speakingPath,
            new { dailyPlanItemId = speaking.Id }, idempotencyKey: $"plan-{speaking.Id}");
        Assert.Equal(HttpStatusCode.OK, resumed.StatusCode);
        Assert.Equal(speakingAttempt.AttemptId, (await resumed.Content.ReadFromJsonAsync<AttemptResponse>())!.AttemptId);
        var speakingCompletionPath = $"/api/v1/attempts/{speakingAttempt.AttemptId}/complete";
        using var speakingCompleted = await SendJsonAsync(learner, HttpMethod.Post, speakingCompletionPath, body: null);
        Assert.Equal(HttpStatusCode.OK, speakingCompleted.StatusCode);
        var speakingResult = await speakingCompleted.Content.ReadFromJsonAsync<SpeakingPracticeResult>();
        Assert.True(speakingResult!.PracticeOnly);
        Assert.Null(speakingResult.Score);
        using var speakingReplay = await SendJsonAsync(learner, HttpMethod.Post, speakingCompletionPath, body: null);
        Assert.True((await speakingReplay.Content.ReadFromJsonAsync<SpeakingPracticeResult>())!.Replayed);
        Assert.Equal(1, await db.ExperienceLedger.CountAsync(item => item.AttemptId == speakingAttempt.AttemptId));
        Assert.False(await db.ActivityAnswers.AnyAsync(item => item.AttemptId == speakingAttempt.AttemptId));
        Assert.False(await db.LearningEvidence.AnyAsync(item => item.AttemptId == speakingAttempt.AttemptId));
        var history = await learner.GetFromJsonAsync<SpeakingHistoryResponse[]>("/api/v1/speaking/history");
        Assert.Collection(history!,
            item => Assert.Equal("Speaking: ordering at a café", item.Title),
            item => Assert.Equal("Speaking: asking for directions", item.Title));
        Assert.Empty((await otherLearner.GetFromJsonAsync<SpeakingHistoryResponse[]>("/api/v1/speaking/history"))!);

        var progress = await learner.GetFromJsonAsync<ProgressResponse>("/api/v1/progress");
        var listening = progress!.Skills.Single(skill => skill.Skill == "Listening");
        Assert.NotNull(listening.Value);
        Assert.Equal(3, listening.EvidenceCount);
        Assert.Null(progress.Skills.Single(skill => skill.Skill == "Speaking").Value);
        var existingPlan = (await learner.GetFromJsonAsync<DashboardResponse>("/api/v1/dashboard"))!.DailyPlan;
        Assert.Equal(plan.Select(item => item.Id), existingPlan.Select(item => item.Id));
        Assert.All(existingPlan, item => Assert.Equal("Completed", item.Status));
    }

    [Fact]
    public async Task TutorDialogue_RequiresSignedNextStepAndPersistsNoLearningEvidence()
    {
        await using var factory = new EchoaApiFactory(RequiredIsolatedTestConnectionString());
        using var learner = factory.CreateClient();
        await using var setup = factory.Services.CreateAsyncScope();
        var db = setup.ServiceProvider.GetRequiredService<EchoaDbContext>();
        await db.Database.EnsureDeletedAsync();
        await db.Database.MigrateAsync();
        var email = await CreateConfirmedLearnerAsync(setup.ServiceProvider, "tutor-dialogue");
        await LoginAsync(learner, email);

        using var firstResponse = await SendJsonAsync(learner, HttpMethod.Post, "/api/v1/tutor/reply",
            new { message = "Could I have tea, please? private-marker", scenarioId = "cafe-order", turn = 0 });
        Assert.Equal(HttpStatusCode.OK, firstResponse.StatusCode);
        var first = await firstResponse.Content.ReadFromJsonAsync<TutorDialogueResponse>();
        Assert.NotNull(first?.StateToken);
        Assert.Contains("Good polite request", first.Text);

        using var skippedStep = await SendJsonAsync(learner, HttpMethod.Post, "/api/v1/tutor/reply",
            new { message = "That's all", scenarioId = "cafe-order", turn = 2 });
        Assert.Equal(HttpStatusCode.BadRequest, skippedStep.StatusCode);

        using var wrongScenario = await SendJsonAsync(learner, HttpMethod.Post, "/api/v1/tutor/reply",
            new { message = "I watched a film", scenarioId = "yesterday-story", turn = 1, stateToken = first.StateToken });
        Assert.Equal(HttpStatusCode.BadRequest, wrongScenario.StatusCode);

        using var secondResponse = await SendJsonAsync(learner, HttpMethod.Post, "/api/v1/tutor/reply",
            new { message = "To go, please", scenarioId = "cafe-order", turn = 1, stateToken = first.StateToken });
        Assert.Equal(HttpStatusCode.OK, secondResponse.StatusCode);
        var second = await secondResponse.Content.ReadFromJsonAsync<TutorDialogueResponse>();
        Assert.NotNull(second?.StateToken);
        Assert.Equal(2, second.NextTurn);

        using var completion = await SendJsonAsync(learner, HttpMethod.Post, "/api/v1/tutor/reply",
            new { message = "That's all, thank you", scenarioId = "cafe-order", turn = 2, stateToken = second.StateToken });
        Assert.Equal(HttpStatusCode.OK, completion.StatusCode);
        var final = await completion.Content.ReadFromJsonAsync<TutorDialogueResponse>();
        Assert.True(final?.Completed);
        Assert.Null(final?.StateToken);
        Assert.False(final!.ConversationPersisted);

        var learnerId = (await setup.ServiceProvider.GetRequiredService<UserManager<EchoaUser>>().FindByEmailAsync(email))!.Id;
        Assert.Empty(await db.ActivityAttempts.Where(attempt => attempt.LearnerId == learnerId).ToListAsync());
        Assert.Empty(await db.LearningEvidence.Where(evidence => evidence.LearnerId == learnerId).ToListAsync());
        Assert.DoesNotContain("private-marker", first.Text + second.Text + final.Text);
    }

    [Fact]
    public async Task TutorPersonalization_IsExplicitAndUsesOnlyTheAuthenticatedLearnersOwnSummary()
    {
        await using var factory = new EchoaApiFactory(RequiredIsolatedTestConnectionString());
        using var learnerA = factory.CreateClient();
        using var learnerB = factory.CreateClient();
        await using var setup = factory.Services.CreateAsyncScope();
        var db = setup.ServiceProvider.GetRequiredService<EchoaDbContext>();
        await db.Database.EnsureDeletedAsync();
        await db.Database.MigrateAsync();
        var emailA = await CreateConfirmedLearnerAsync(setup.ServiceProvider, "tutor-context-a");
        var emailB = await CreateConfirmedLearnerAsync(setup.ServiceProvider, "tutor-context-b");
        await LoginAsync(learnerA, emailA);
        await LoginAsync(learnerB, emailB);

        var userA = await setup.ServiceProvider.GetRequiredService<UserManager<EchoaUser>>().FindByEmailAsync(emailA);
        Assert.NotNull(userA);
        var now = DateTimeOffset.UtcNow;
        db.SkillEstimates.Add(SkillEstimate.Create(userA.Id, "en", LearningSkill.Grammar, 4.2m, 0.8m,
            AdaptiveSkillEstimator.AlgorithmVersion, now, evidenceCount: 3));
        db.LearnerGoals.Add(LearnerGoal.Create(userA.Id, 25, 4, now));
        var repeatedAttemptOne = LearningActivityAttempt.Start(userA.Id, "en", "grammar-simple-past-01", "1",
            LearningSkill.Grammar, 1, null, "tutor-miss-repeat-one", now.AddMinutes(-4));
        repeatedAttemptOne.Complete(0.2m, now.AddMinutes(-3));
        var repeatedAttemptTwo = LearningActivityAttempt.Start(userA.Id, "en", "grammar-simple-past-01", "1",
            LearningSkill.Grammar, 1, null, "tutor-miss-repeat-two", now.AddMinutes(-2));
        repeatedAttemptTwo.Complete(0.2m, now.AddMinutes(-1));
        var expiredAttempt = LearningActivityAttempt.Start(userA.Id, "en", "grammar-expired-01", "1",
            LearningSkill.Grammar, 1, null, "tutor-miss-expired", now.AddDays(-92));
        expiredAttempt.Complete(0.2m, now.AddDays(-91));
        var otherLanguageAttemptOne = LearningActivityAttempt.Start(userA.Id, "fr", "grammar-french-01", "1",
            LearningSkill.Grammar, 1, null, "tutor-miss-french-one", now.AddMinutes(-8));
        otherLanguageAttemptOne.Complete(0.2m, now.AddMinutes(-7));
        var otherLanguageAttemptTwo = LearningActivityAttempt.Start(userA.Id, "fr", "grammar-french-02", "1",
            LearningSkill.Grammar, 1, null, "tutor-miss-french-two", now.AddMinutes(-6));
        otherLanguageAttemptTwo.Complete(0.2m, now.AddMinutes(-5));
        db.ActivityAttempts.AddRange(repeatedAttemptOne, repeatedAttemptTwo, expiredAttempt,
            otherLanguageAttemptOne, otherLanguageAttemptTwo);
        db.LearningEvidence.AddRange(
            LearningEvidence.FromCompletedAttempt(repeatedAttemptOne, "test-v1"),
            LearningEvidence.FromCompletedAttempt(repeatedAttemptTwo, "test-v1"),
            LearningEvidence.FromCompletedAttempt(expiredAttempt, "test-v1"),
            LearningEvidence.FromCompletedAttempt(otherLanguageAttemptOne, "test-v1"),
            LearningEvidence.FromCompletedAttempt(otherLanguageAttemptTwo, "test-v1"));
        await db.SaveChangesAsync();

        using var optedOut = await SendJsonAsync(learnerA, HttpMethod.Post, "/api/v1/tutor/reply",
            new { message = "Can you explain the past tense?", includeMyProgress = false });
        Assert.Equal(HttpStatusCode.OK, optedOut.StatusCode);
        var generic = await optedOut.Content.ReadFromJsonAsync<TutorPersonalizedReply>();
        Assert.NotNull(generic);
        Assert.False(generic.Personalized);
        Assert.DoesNotContain("Based on your saved progress", generic.Text, StringComparison.Ordinal);

        using var optedIn = await SendJsonAsync(learnerA, HttpMethod.Post, "/api/v1/tutor/reply",
            new { message = "Can you explain the past tense?", includeMyProgress = true });
        Assert.Equal(HttpStatusCode.OK, optedIn.StatusCode);
        var tailored = await optedIn.Content.ReadFromJsonAsync<TutorPersonalizedReply>();
        Assert.NotNull(tailored);
        Assert.True(tailored.Personalized);
        Assert.Contains("Grammar", tailored.Text, StringComparison.Ordinal);
        Assert.Contains("25 minutes a day across 4 days a week", tailored.Text, StringComparison.Ordinal);
        Assert.DoesNotContain("repeated misses in Grammar", tailored.Text, StringComparison.Ordinal);
        Assert.True(optedIn.Headers.CacheControl?.NoStore == true);

        var newActivityVersion = LearningActivityAttempt.Start(userA.Id, "en", "grammar-simple-past-01", "2",
            LearningSkill.Grammar, 1, null, "tutor-miss-new-version", now.AddMinutes(-30));
        newActivityVersion.Complete(0.2m, now.AddMinutes(-29));
        db.ActivityAttempts.Add(newActivityVersion);
        db.LearningEvidence.Add(LearningEvidence.FromCompletedAttempt(newActivityVersion, "test-v1"));
        await db.SaveChangesAsync();

        using var distinctMisses = await SendJsonAsync(learnerA, HttpMethod.Post, "/api/v1/tutor/reply",
            new { message = "Can you explain the past tense?", includeMyProgress = true });
        Assert.Equal(HttpStatusCode.OK, distinctMisses.StatusCode);
        var distinctMissReply = await distinctMisses.Content.ReadFromJsonAsync<TutorPersonalizedReply>();
        Assert.NotNull(distinctMissReply);
        Assert.Contains("repeated misses in Grammar", distinctMissReply.Text, StringComparison.Ordinal);

        userA.LearningLanguage = "fr";
        Assert.True((await setup.ServiceProvider.GetRequiredService<UserManager<EchoaUser>>().UpdateAsync(userA)).Succeeded);
        using var unsupportedLanguageReply = await SendJsonAsync(learnerA, HttpMethod.Post, "/api/v1/tutor/reply",
            new { message = "Can you explain the past tense?", includeMyProgress = true });
        Assert.Equal(HttpStatusCode.OK, unsupportedLanguageReply.StatusCode);
        var unsupportedLanguageResult = await unsupportedLanguageReply.Content.ReadFromJsonAsync<TutorPersonalizedReply>();
        Assert.NotNull(unsupportedLanguageResult);
        Assert.False(unsupportedLanguageResult.Personalized);
        Assert.DoesNotContain("Based on your saved progress", unsupportedLanguageResult.Text, StringComparison.Ordinal);

        using var learnerBReply = await SendJsonAsync(learnerB, HttpMethod.Post, "/api/v1/tutor/reply",
            new { message = "Can you explain the past tense?", includeMyProgress = true });
        Assert.Equal(HttpStatusCode.OK, learnerBReply.StatusCode);
        var unrelated = await learnerBReply.Content.ReadFromJsonAsync<TutorPersonalizedReply>();
        Assert.NotNull(unrelated);
        Assert.False(unrelated.Personalized);
        Assert.DoesNotContain("Grammar", unrelated.Text, StringComparison.Ordinal);
    }

    [Fact]
    public async Task DailyPlan_UnlocksActivitiesInOrderAndRecoversPreviouslyStalledPlan()
    {
        await using var factory = new EchoaApiFactory(RequiredIsolatedTestConnectionString());
        using var learner = factory.CreateClient();
        await using var setup = factory.Services.CreateAsyncScope();
        var db = setup.ServiceProvider.GetRequiredService<EchoaDbContext>();
        await db.Database.EnsureDeletedAsync();
        await db.Database.MigrateAsync();
        var email = await CreateConfirmedLearnerAsync(setup.ServiceProvider, "plan-sequence");
        await LoginAsync(learner, email);

        var dashboard = await learner.GetFromJsonAsync<DashboardResponse>("/api/v1/dashboard");
        Assert.NotNull(dashboard);
        var listening = dashboard.DailyPlan[0];
        var vocabulary = dashboard.DailyPlan[1];
        Assert.Equal("listening-coffee-01", listening.ActivityCode);
        Assert.Equal("vocabulary-journey-01", vocabulary.ActivityCode);
        using var premature = await SendJsonAsync(learner, HttpMethod.Post,
            $"/api/v1/activities/{vocabulary.ActivityCode}/attempts", new { dailyPlanItemId = vocabulary.Id },
            idempotencyKey: $"plan-{vocabulary.Id}");
        Assert.Equal(HttpStatusCode.Conflict, premature.StatusCode);

        using var started = await SendJsonAsync(learner, HttpMethod.Post,
            $"/api/v1/activities/{listening.ActivityCode}/attempts", new { dailyPlanItemId = listening.Id },
            idempotencyKey: $"plan-{listening.Id}");
        Assert.Equal(HttpStatusCode.Created, started.StatusCode);
        var attempt = await started.Content.ReadFromJsonAsync<AttemptResponse>();
        Assert.NotNull(attempt);
        using var answered = await SendJsonAsync(learner, HttpMethod.Put,
            $"/api/v1/attempts/{attempt.AttemptId}/answer", new { answer = "no milk" });
        Assert.Equal(HttpStatusCode.OK, answered.StatusCode);
        var completePath = $"/api/v1/attempts/{attempt.AttemptId}/complete";
        using var completed = await SendJsonAsync(learner, HttpMethod.Post, completePath, body: null);
        Assert.Equal(HttpStatusCode.OK, completed.StatusCode);
        using var replay = await SendJsonAsync(learner, HttpMethod.Post, completePath, body: null);
        Assert.True((await replay.Content.ReadFromJsonAsync<CompletionResponse>())!.Replayed);

        var persisted = await db.DailyPlanItems.AsNoTracking().OrderBy(item => item.Position).ToListAsync();
        Assert.Equal(DailyPlanStatus.Completed, persisted[0].Status);
        Assert.Equal(DailyPlanStatus.Available, persisted[1].Status);
        Assert.All(persisted.Skip(2), item => Assert.Equal(DailyPlanStatus.Pending, item.Status));

        // Recreate the state written by the old completion flow.
        await db.DailyPlanItems.Where(item => item.Id == vocabulary.Id)
            .ExecuteUpdateAsync(setters => setters.SetProperty(item => item.Status, DailyPlanStatus.Pending));
        var recovered = await learner.GetFromJsonAsync<DashboardResponse>("/api/v1/dashboard");
        Assert.NotNull(recovered);
        Assert.Equal(vocabulary.Id, Assert.Single(recovered.DailyPlan, item => item.Status == "Available").Id);
        using var next = await SendJsonAsync(learner, HttpMethod.Post,
            $"/api/v1/activities/{vocabulary.ActivityCode}/attempts", new { dailyPlanItemId = vocabulary.Id },
            idempotencyKey: $"plan-{vocabulary.Id}");
        Assert.Equal(HttpStatusCode.Created, next.StatusCode);
        var vocabularyAttempt = await next.Content.ReadFromJsonAsync<AttemptResponse>();
        Assert.NotNull(vocabularyAttempt);
        using var vocabularyAnswer = await SendJsonAsync(learner, HttpMethod.Put,
            $"/api/v1/attempts/{vocabularyAttempt.AttemptId}/answer", new { answer = "journey" });
        Assert.Equal(HttpStatusCode.OK, vocabularyAnswer.StatusCode);
        using var vocabularyCompletion = await SendJsonAsync(learner, HttpMethod.Post,
            $"/api/v1/attempts/{vocabularyAttempt.AttemptId}/complete", body: null);
        Assert.Equal(HttpStatusCode.OK, vocabularyCompletion.StatusCode);

        var advanced = await learner.GetFromJsonAsync<DashboardResponse>("/api/v1/dashboard");
        Assert.NotNull(advanced);
        Assert.Equal("Completed", advanced.DailyPlan.Single(item => item.Id == vocabulary.Id).Status);
        Assert.Equal(dashboard.DailyPlan[2].Id, Assert.Single(advanced.DailyPlan, item => item.Status == "Available").Id);
    }

    [Fact]
    public async Task YouTubeSong_IsOwnerOnlyIdempotentAndSendsTheProgressSnapshotToRastro()
    {
        await using var baseFactory = new EchoaApiFactory(RequiredIsolatedTestConnectionString());
        string ownerEmail, otherEmail;
        await using (var setup = baseFactory.Services.CreateAsyncScope())
        {
            var setupDb = setup.ServiceProvider.GetRequiredService<EchoaDbContext>();
            await setupDb.Database.EnsureDeletedAsync();
            await setupDb.Database.MigrateAsync();
            ownerEmail = await CreateConfirmedLearnerAsync(setup.ServiceProvider, "song-owner");
            otherEmail = await CreateConfirmedLearnerAsync(setup.ServiceProvider, "song-other");
        }
        var stub = new RastroStub();
        await using var factory = baseFactory.WithWebHostBuilder(builder =>
        {
            builder.UseSetting("Echoa:Rastro:OwnerEmail", ownerEmail.ToUpperInvariant());
            builder.UseSetting("Echoa:Rastro:Url", "https://rastro.example/api/integracoes/echoa");
            builder.UseSetting("Echoa:Rastro:Secret", RastroStub.Secret);
            builder.ConfigureTestServices(services => services.AddHttpClient(Echoa.Api.RastroSync.ClientName)
                .ConfigurePrimaryHttpMessageHandler(() => stub));
        });
        using var owner = factory.CreateClient();
        using var other = factory.CreateClient();
        await LoginAsync(owner, ownerEmail);
        await LoginAsync(other, otherEmail);
        const string path = "/api/v1/music/youtube/sessions";
        var song = new { artist = "The Example Band", title = "Morning Steps", mode = "fill", correctWords = 24, totalWords = 25, durationSeconds = 262 };

        using var denied = await SendJsonAsync(other, HttpMethod.Post, path, song, Guid.NewGuid().ToString());
        Assert.Equal(HttpStatusCode.NotFound, denied.StatusCode);
        using var deniedStatus = await other.GetAsync("/api/v1/rastro/status");
        Assert.Equal(HttpStatusCode.NotFound, deniedStatus.StatusCode);
        using var invalid = await SendJsonAsync(owner, HttpMethod.Post, path, song with { correctWords = 26 }, Guid.NewGuid().ToString());
        Assert.Equal(HttpStatusCode.BadRequest, invalid.StatusCode);
        Assert.Empty(stub.Bodies);

        var key = Guid.NewGuid().ToString();
        using var completed = await SendJsonAsync(owner, HttpMethod.Post, path, song, key);
        Assert.Equal(HttpStatusCode.OK, completed.StatusCode);
        var result = await completed.Content.ReadFromJsonAsync<SongSessionResponse>();
        Assert.Equal("sent", result!.RastroStatus);
        Assert.Equal(0.96m, result.Score);
        using var replay = await SendJsonAsync(owner, HttpMethod.Post, path, song, key);
        var replayed = await replay.Content.ReadFromJsonAsync<SongSessionResponse>();
        Assert.True(replayed!.Replayed);
        Assert.Equal(result.AttemptId, replayed.AttemptId);

        using var sent = System.Text.Json.JsonDocument.Parse(Assert.Single(stub.Bodies));
        var session = Assert.Single(sent.RootElement.GetProperty("sessions").EnumerateArray());
        Assert.Equal("listening_exercise", session.GetProperty("type").GetString());
        Assert.Equal("en-US", session.GetProperty("language").GetString());
        Assert.Equal(96, session.GetProperty("score").GetInt32());
        Assert.Equal(262, session.GetProperty("durationSeconds").GetInt32());
        Assert.Equal("Música: The Example Band – Morning Steps", session.GetProperty("topic").GetString());
        var progress = sent.RootElement.GetProperty("progress");
        Assert.Equal(result.XpAwarded, progress.GetProperty("totalXp").GetInt32());
        Assert.Equal(1, progress.GetProperty("streakDays").GetInt32());
        Assert.Equal(6, progress.GetProperty("skills").GetArrayLength());
        Assert.Single(progress.GetProperty("achievements").EnumerateArray());
        Assert.DoesNotContain(ownerEmail, stub.Bodies.Single(), StringComparison.OrdinalIgnoreCase);

        // Rastro being down must not lose or fail the practice; a later sync carries everything.
        stub.Status = HttpStatusCode.InternalServerError;
        using var offline = await SendJsonAsync(owner, HttpMethod.Post, path, song with { title = "Second Song" }, Guid.NewGuid().ToString());
        Assert.Equal(HttpStatusCode.OK, offline.StatusCode);
        Assert.Equal("rejected", (await offline.Content.ReadFromJsonAsync<SongSessionResponse>())!.RastroStatus);
        stub.Status = HttpStatusCode.OK;
        using var resync = await SendJsonAsync(owner, HttpMethod.Post, "/api/v1/rastro/sync", new { });
        Assert.Equal(HttpStatusCode.OK, resync.StatusCode);
        using var latest = System.Text.Json.JsonDocument.Parse(stub.Bodies.Last());
        Assert.Equal(2, latest.RootElement.GetProperty("sessions").GetArrayLength());

        await using var check = factory.Services.CreateAsyncScope();
        var db = check.ServiceProvider.GetRequiredService<EchoaDbContext>();
        Assert.Equal(2, await db.ActivityAttempts.CountAsync());
        Assert.Equal(2, await db.ExperienceLedger.CountAsync());
        Assert.False(await db.LearningEvidence.AnyAsync());
    }

    [Fact]
    public async Task StudyWeek_IsReadOnlyBoundedAndOwnedByTheAuthenticatedLearner()
    {
        await using var factory = new EchoaApiFactory(RequiredIsolatedTestConnectionString());
        using var anonymous = factory.CreateClient();
        using var learner = factory.CreateClient();
        using var otherLearner = factory.CreateClient();
        await using var setup = factory.Services.CreateAsyncScope();
        var db = setup.ServiceProvider.GetRequiredService<EchoaDbContext>();
        await db.Database.EnsureDeletedAsync();
        await db.Database.MigrateAsync();
        await LoginAsync(learner, await CreateConfirmedLearnerAsync(setup.ServiceProvider, "agenda-owner"));
        await LoginAsync(otherLearner, await CreateConfirmedLearnerAsync(setup.ServiceProvider, "agenda-other"));
        var profile = await learner.GetFromJsonAsync<ProfileResponse>("/api/v1/me");
        var otherProfile = await otherLearner.GetFromJsonAsync<ProfileResponse>("/api/v1/me");
        Assert.NotNull(profile);
        Assert.NotNull(otherProfile);

        const string route = "/api/v1/study-plan/week";
        using var unauthorized = await anonymous.GetAsync(route);
        Assert.Equal(HttpStatusCode.Unauthorized, unauthorized.StatusCode);
        using var initialResponse = await learner.GetAsync(route);
        Assert.Equal(HttpStatusCode.OK, initialResponse.StatusCode);
        Assert.True(initialResponse.Headers.CacheControl?.NoStore);
        Assert.True(initialResponse.Headers.CacheControl?.Private);
        var initial = await initialResponse.Content.ReadFromJsonAsync<StudyWeekResponse>();
        Assert.NotNull(initial);
        Assert.Equal(7, initial.Days.Count);
        Assert.All(initial.Days, day => Assert.Empty(day.Activities));
        Assert.False(await db.DailyPlanItems.AnyAsync());
        var monday = initial.Days[0].Date;
        Assert.Equal(DayOfWeek.Monday, monday.DayOfWeek);
        Assert.Equal(Enumerable.Range(0, 7).Select(monday.AddDays), initial.Days.Select(day => day.Date));
        Assert.Contains(initial.Days, day => day.Date == initial.Today);

        var morning = DailyPlanItem.Create(profile.Id, "en", monday, 0, "Primeira lição", "Escuta",
            10, DailyPlanStatus.Available, "listening-coffee-01");
        morning.Start(DateTimeOffset.UtcNow.AddMinutes(-10));
        morning.Complete(DateTimeOffset.UtcNow);
        var afternoon = DailyPlanItem.Create(profile.Id, "en", monday, 1, "Segunda lição", "Vocabulário",
            15, DailyPlanStatus.Available, "vocabulary-journey-01");
        var lastDay = DailyPlanItem.Create(profile.Id, "en", monday.AddDays(6), 0, "Domingo", "Gramática",
            10, DailyPlanStatus.Pending, "grammar-simple-past-01");
        db.DailyPlanItems.AddRange(afternoon, morning, lastDay,
            DailyPlanItem.Create(profile.Id, "en", monday.AddDays(-1), 0, "Domingo anterior", "Escuta", 10,
                DailyPlanStatus.Available, "listening-coffee-01"),
            DailyPlanItem.Create(profile.Id, "en", monday.AddDays(7), 0, "Segunda seguinte", "Escuta", 10,
                DailyPlanStatus.Available, "listening-coffee-01"),
            DailyPlanItem.Create(profile.Id, "en", monday, 2, "Item antigo", "Sem lição associada", 10,
                DailyPlanStatus.Pending),
            DailyPlanItem.Create(otherProfile.Id, "en", monday, 0, "Plano de outra conta", "Leitura", 10,
                DailyPlanStatus.Available, "reading-park-01"));
        await db.SaveChangesAsync();

        var week = await learner.GetFromJsonAsync<StudyWeekResponse>(route);
        Assert.NotNull(week);
        Assert.Equal([morning.Id, afternoon.Id], week.Days[0].Activities.Select(activity => activity.Id));
        Assert.Equal(["Completed", "Available"], week.Days[0].Activities.Select(activity => activity.Status));
        Assert.Equal("vocabulary-journey-01", week.Days[0].Activities[1].ActivityCode);
        Assert.All(week.Days.Skip(1).Take(5), day => Assert.Empty(day.Activities));
        Assert.Equal(lastDay.Id, Assert.Single(week.Days[6].Activities).Id);
    }

    [Fact]
    public async Task AuthenticatedLearners_CannotAccessEachOthersLearningResources_AndSubmissionsAreIdempotent()
    {
        var connectionString = RequiredIsolatedTestConnectionString();
        await using var factory = new EchoaApiFactory(connectionString);
        using var learnerA = factory.CreateClient();
        using var learnerB = factory.CreateClient();
        string emailA, emailB;
        Guid learnerAId;

        await using (var setupScope = factory.Services.CreateAsyncScope())
        {
            var db = setupScope.ServiceProvider.GetRequiredService<EchoaDbContext>();
            await db.Database.EnsureDeletedAsync();
            await db.Database.MigrateAsync();
            emailA = await RegisterAndConfirmAsync(factory, learnerA);
            emailB = await CreateConfirmedLearnerAsync(setupScope.ServiceProvider, "owner-b");
            await LoginAsync(learnerB, emailB);

        var originalProfileA = await learnerA.GetFromJsonAsync<ProfileResponse>("/api/v1/me");
        learnerAId = originalProfileA!.Id;
        var csrfForProfileB = await RequestCsrfAsync(learnerB);
        using (var profileUpdate = await SendJsonAsync(learnerB, HttpMethod.Patch, "/api/v1/me",
            new { displayName = "Owner B Updated", preferredUiLanguage = "en-US" }, csrfToken: csrfForProfileB))
            Assert.Equal(HttpStatusCode.OK, profileUpdate.StatusCode);
        var profileB = await learnerB.GetFromJsonAsync<ProfileResponse>("/api/v1/me");
        var profileAAfterBUpdate = await learnerA.GetFromJsonAsync<ProfileResponse>("/api/v1/me");
        Assert.Equal("Owner B Updated", profileB!.DisplayName);
        Assert.Equal(originalProfileA!.DisplayName, profileAAfterBUpdate!.DisplayName);
        }

        var initialGoalsA = await learnerA.GetFromJsonAsync<GoalsResponse>("/api/v1/goals");
        var initialGoalsB = await learnerB.GetFromJsonAsync<GoalsResponse>("/api/v1/goals");
        Assert.Null(initialGoalsA!.DailyMinutesTarget);
        Assert.Null(initialGoalsB!.WeeklyActiveDaysTarget);
        using (var setGoal = await SendJsonAsync(learnerA, HttpMethod.Put, "/api/v1/goals",
            new { dailyMinutesTarget = 30, weeklyActiveDaysTarget = 4 }))
            Assert.Equal(HttpStatusCode.OK, setGoal.StatusCode);
        var updatedGoalsA = await learnerA.GetFromJsonAsync<GoalsResponse>("/api/v1/goals");
        var unchangedGoalsB = await learnerB.GetFromJsonAsync<GoalsResponse>("/api/v1/goals");
        Assert.Equal(30, updatedGoalsA!.DailyMinutesTarget);
        Assert.Equal(4, updatedGoalsA.WeeklyActiveDaysTarget);
        Assert.Null(unchangedGoalsB!.DailyMinutesTarget);
        using (var invalidGoal = await SendJsonAsync(learnerA, HttpMethod.Put, "/api/v1/goals",
            new { dailyMinutesTarget = 7, weeklyActiveDaysTarget = 4 }))
            Assert.Equal(HttpStatusCode.BadRequest, invalidGoal.StatusCode);

        var newCardResponse = await SendJsonAsync(learnerA, HttpMethod.Post,
            "/api/v1/vocabulary/cards", new { term = "luminous", meaning = "emitindo luz" });
        Assert.Equal(HttpStatusCode.Created, newCardResponse.StatusCode);
        var card = await newCardResponse.Content.ReadFromJsonAsync<CardResponse>();
        Assert.NotNull(card);

        using var contextualCardResponse = await SendJsonAsync(learnerA, HttpMethod.Post,
            "/api/v1/vocabulary/cards", new { term = "further", meaning = "mais longe; adiante" });
        Assert.Equal(HttpStatusCode.Created, contextualCardResponse.StatusCode);
        using var duplicateContextualCard = await SendJsonAsync(learnerA, HttpMethod.Post,
            "/api/v1/vocabulary/cards", new { term = "FURTHER", meaning = "uma definição diferente" });
        Assert.Equal(HttpStatusCode.Conflict, duplicateContextualCard.StatusCode);

        var learnerBQueue = await learnerB.GetFromJsonAsync<ReviewQueueResponse>("/api/v1/vocabulary/reviews");
        Assert.NotNull(learnerBQueue);
        Assert.DoesNotContain(learnerBQueue.Cards, item => item.Id == card.Id);
        Assert.DoesNotContain(learnerBQueue.Cards, item => item.Term.Equals("further", StringComparison.OrdinalIgnoreCase));

        var foreignReview = await SendJsonAsync(learnerB, HttpMethod.Post,
            $"/api/v1/vocabulary/cards/{card.Id}/review", new { grade = 4 },
            idempotencyKey: "foreign-review-1");
        Assert.Equal(HttpStatusCode.NotFound, foreignReview.StatusCode);

        var reviewKey = "owner-review-" + Guid.NewGuid().ToString("N");
        var reviewResponse = await SendJsonAsync(learnerA, HttpMethod.Post,
            $"/api/v1/vocabulary/cards/{card.Id}/review", new { grade = 4 }, idempotencyKey: reviewKey);
        Assert.Equal(HttpStatusCode.OK, reviewResponse.StatusCode);
        var replayedReview = await SendJsonAsync(learnerA, HttpMethod.Post,
            $"/api/v1/vocabulary/cards/{card.Id}/review", new { grade = 4 }, idempotencyKey: reviewKey);
        Assert.Equal(HttpStatusCode.OK, replayedReview.StatusCode);
        Assert.True((await replayedReview.Content.ReadFromJsonAsync<ReviewResponse>())!.Replayed);

        var attemptKey = "owner-attempt-" + Guid.NewGuid().ToString("N");
        var attemptResponse = await SendJsonAsync(learnerA, HttpMethod.Post,
            "/api/v1/activities/reading-park-01/attempts", new { dailyPlanItemId = (Guid?)null },
            idempotencyKey: attemptKey);
        Assert.Equal(HttpStatusCode.Created, attemptResponse.StatusCode);
        var attempt = await attemptResponse.Content.ReadFromJsonAsync<AttemptResponse>();
        Assert.NotNull(attempt);

        var replayedAttempt = await SendJsonAsync(learnerA, HttpMethod.Post,
            "/api/v1/activities/reading-park-01/attempts", new { dailyPlanItemId = (Guid?)null },
            idempotencyKey: attemptKey);
        Assert.Equal(HttpStatusCode.OK, replayedAttempt.StatusCode);
        Assert.Equal(attempt.AttemptId, (await replayedAttempt.Content.ReadFromJsonAsync<AttemptResponse>())!.AttemptId);

        var foreignAnswer = await SendJsonAsync(learnerB, HttpMethod.Put,
            $"/api/v1/attempts/{attempt.AttemptId}/answer", new { answer = "by the river" });
        Assert.Equal(HttpStatusCode.NotFound, foreignAnswer.StatusCode);
        var foreignCompletion = await SendJsonAsync(learnerB, HttpMethod.Post,
            $"/api/v1/attempts/{attempt.AttemptId}/complete", body: null);
        Assert.Equal(HttpStatusCode.NotFound, foreignCompletion.StatusCode);

        var answerResponse = await SendJsonAsync(learnerA, HttpMethod.Put,
            $"/api/v1/attempts/{attempt.AttemptId}/answer", new { answer = "by the river" });
        Assert.True((await answerResponse.Content.ReadFromJsonAsync<AnswerResponse>())!.IsCorrect);
        var duplicateAnswer = await SendJsonAsync(learnerA, HttpMethod.Put,
            $"/api/v1/attempts/{attempt.AttemptId}/answer", new { answer = "an unrelated response" });
        var duplicateAnswerResult = await duplicateAnswer.Content.ReadFromJsonAsync<AnswerResponse>();
        Assert.True(duplicateAnswerResult!.IsCorrect);
        Assert.True(duplicateAnswerResult.Replayed);

        var completion = await SendJsonAsync(learnerA, HttpMethod.Post,
            $"/api/v1/attempts/{attempt.AttemptId}/complete", body: null);
        Assert.Equal(HttpStatusCode.OK, completion.StatusCode);
        var completionResult = await completion.Content.ReadFromJsonAsync<CompletionResponse>();
        Assert.NotNull(completionResult);
        Assert.True(completionResult.XpAwarded > 0);
        var duplicateCompletion = await SendJsonAsync(learnerA, HttpMethod.Post,
            $"/api/v1/attempts/{attempt.AttemptId}/complete", body: null);
        var duplicateCompletionResult = await duplicateCompletion.Content.ReadFromJsonAsync<CompletionResponse>();
        Assert.True(duplicateCompletionResult!.Replayed);
        Assert.Equal(completionResult.XpAwarded, duplicateCompletionResult.XpAwarded);

        var achievementsAAfterFirstActivity = await learnerA.GetFromJsonAsync<AchievementResponse[]>("/api/v1/achievements");
        var achievementsBAfterFirstActivity = await learnerB.GetFromJsonAsync<AchievementResponse[]>("/api/v1/achievements");
        Assert.Equal(AchievementCatalog.All.Select(item => item.Code), achievementsAAfterFirstActivity!.Select(item => item.Code));
        Assert.Equal(AchievementCatalog.All.Select(item => item.Code), achievementsBAfterFirstActivity!.Select(item => item.Code));
        Assert.Equal("first-activity", Assert.Single(achievementsAAfterFirstActivity!, item => item.EarnedAt is not null).Code);
        Assert.All(achievementsBAfterFirstActivity!, item => Assert.Null(item.EarnedAt));
        await using (var firstAchievementScope = factory.Services.CreateAsyncScope())
        {
            var firstAchievementDb = firstAchievementScope.ServiceProvider.GetRequiredService<EchoaDbContext>();
            Assert.Equal(1, await firstAchievementDb.AchievementAwards.CountAsync(item => item.LearnerId == learnerAId));
        }

        await using var verificationScope = factory.Services.CreateAsyncScope();
        var verificationDb = verificationScope.ServiceProvider.GetRequiredService<EchoaDbContext>();
        var adaptiveBeforeIndependentEvidence = await verificationDb.SkillEstimates
            .Where(item => item.LearnerId == learnerAId
                && item.LanguageCode == "en" && item.Skill == Echoa.Domain.Learning.LearningSkill.Reading)
            .ToListAsync();
        Assert.Empty(adaptiveBeforeIndependentEvidence);

        await CompleteActivityAsync(learnerA, "reading-market-01", "oranges and bread");
        var afterTwoActivities = await verificationDb.SkillEstimates
            .Where(item => item.LanguageCode == "en" && item.Skill == Echoa.Domain.Learning.LearningSkill.Reading)
            .ToListAsync();
        Assert.Empty(afterTwoActivities);

        await CompleteActivityAsync(learnerA, "reading-library-01", "a history book");

        var evidence = await verificationDb.LearningEvidence.SingleAsync(item => item.AttemptId == attempt.AttemptId);
        Assert.Equal(evidence.LearnerId, (await verificationDb.ActivityAttempts.SingleAsync(item => item.Id == attempt.AttemptId)).LearnerId);
        Assert.Equal(1, await verificationDb.LearningEvidence.CountAsync(item => item.AttemptId == attempt.AttemptId));
        Assert.Equal(1, await verificationDb.ExperienceLedger.CountAsync(item => item.AttemptId == attempt.AttemptId));
        Assert.Equal(3, await verificationDb.ExperienceLedger.CountAsync(item => item.LearnerId == learnerAId));
        Assert.Equal(1, await verificationDb.ActivityAnswers.CountAsync(item => item.AttemptId == attempt.AttemptId));
        var adaptiveEstimate = await verificationDb.SkillEstimates.SingleAsync(item =>
            item.LearnerId == evidence.LearnerId && item.LanguageCode == "en"
            && item.Skill == Echoa.Domain.Learning.LearningSkill.Reading);
        Assert.Equal(3, adaptiveEstimate.EvidenceCount);
        Assert.Equal("adaptive-v1", adaptiveEstimate.AlgorithmVersion);
        Assert.True(adaptiveEstimate.Value > 5m);

        var progressA = await learnerA.GetFromJsonAsync<ProgressResponse>("/api/v1/progress");
        var progressB = await learnerB.GetFromJsonAsync<ProgressResponse>("/api/v1/progress");
        Assert.Equal(3, progressA!.TotalActivities);
        Assert.False(progressA.HistoryCapped);
        Assert.Equal(3, progressA.Skills.Single(item => item.Skill == "Reading").EvidenceCount);
        Assert.Equal(0, progressB!.TotalActivities);
        Assert.All(progressB.Skills, item => Assert.Null(item.Value));
        var dashboardA = await learnerA.GetFromJsonAsync<DashboardResponse>("/api/v1/dashboard");
        var dashboardB = await learnerB.GetFromJsonAsync<DashboardResponse>("/api/v1/dashboard");
        Assert.Equal(await verificationDb.ExperienceLedger.Where(item => item.LearnerId == learnerAId).SumAsync(item => (long)item.Points), dashboardA!.TotalXp);
        Assert.Equal(Echoa.Domain.Learning.ExperienceLedgerEntry.LevelForTotalXp(dashboardA.TotalXp), dashboardA.GameLevel);
        Assert.True(dashboardA.StreakDays >= 1);
        Assert.Equal(0, dashboardB!.TotalXp);
        Assert.Equal(1, dashboardB.GameLevel);
        Assert.Equal(0, dashboardB.StreakDays);
        Assert.Equal(3, dashboardA.DailyPlan.Count);
        Assert.Equal(6, dashboardB.DailyPlan.Count);
        Assert.Equal(30, dashboardA.DailyPlan.Sum(item => item.DurationMinutes));
        Assert.Equal(60, dashboardB.DailyPlan.Sum(item => item.DurationMinutes));
        Assert.Equal(1, dashboardA.DailyPlan.Count(item => item.Status == "Available"));
        Assert.All(dashboardA.DailyPlan.Where(item => item.Status == "Pending"), item => Assert.NotNull(item.ActivityCode));
        var repeatedDashboardA = await learnerA.GetFromJsonAsync<DashboardResponse>("/api/v1/dashboard");
        Assert.Equal(dashboardA.DailyPlan.Select(item => item.Id), repeatedDashboardA!.DailyPlan.Select(item => item.Id));
        Assert.Equal(3, await verificationDb.DailyPlanItems.CountAsync(item => item.LearnerId == learnerAId));

        using var exportA = await learnerA.GetAsync("/api/v1/me/export");
        using var exportB = await learnerB.GetAsync("/api/v1/me/export");
        Assert.Equal(HttpStatusCode.OK, exportA.StatusCode);
        Assert.Equal("application/json", exportA.Content.Headers.ContentType?.MediaType);
        Assert.Equal("attachment", exportA.Content.Headers.ContentDisposition?.DispositionType);
        var exportAText = await exportA.Content.ReadAsStringAsync();
        using var exportAJson = System.Text.Json.JsonDocument.Parse(exportAText);
        using var exportBJson = System.Text.Json.JsonDocument.Parse(await exportB.Content.ReadAsStringAsync());
        var exportARoot = exportAJson.RootElement;
        var exportBRoot = exportBJson.RootElement;
        Assert.Equal("1.0", exportARoot.GetProperty("schemaVersion").GetString());
        Assert.Equal(emailA, exportARoot.GetProperty("account").GetProperty("email").GetString());
        Assert.Equal(3, exportARoot.GetProperty("learning").GetProperty("attempts").GetArrayLength());
        Assert.Equal(3, exportARoot.GetProperty("learning").GetProperty("evidence").GetArrayLength());
        Assert.Equal(2, exportARoot.GetProperty("vocabulary").GetProperty("cards").GetArrayLength());
        Assert.Empty(exportBRoot.GetProperty("learning").GetProperty("attempts").EnumerateArray());
        Assert.Empty(exportBRoot.GetProperty("vocabulary").GetProperty("cards").EnumerateArray());
        Assert.DoesNotContain("by the river", exportAText, StringComparison.OrdinalIgnoreCase);

        using (var speakingDetail = await learnerA.GetAsync("/api/v1/activities/speaking-repeat-01"))
        {
            Assert.Equal(HttpStatusCode.OK, speakingDetail.StatusCode);
            using var detailJson = System.Text.Json.JsonDocument.Parse(await speakingDetail.Content.ReadAsStringAsync());
            Assert.True(detailJson.RootElement.GetProperty("practiceOnly").GetBoolean());
        }
        var speakingKey = "speaking-" + Guid.NewGuid().ToString("N");
        using var speakingStart = await SendJsonAsync(learnerA, HttpMethod.Post,
            "/api/v1/activities/speaking-repeat-01/attempts", new { dailyPlanItemId = (Guid?)null }, idempotencyKey: speakingKey);
        Assert.Equal(HttpStatusCode.Created, speakingStart.StatusCode);
        var speakingAttempt = await speakingStart.Content.ReadFromJsonAsync<AttemptResponse>();
        Assert.NotNull(speakingAttempt);
        using var submittedSpeakingText = await SendJsonAsync(learnerA, HttpMethod.Put,
            $"/api/v1/attempts/{speakingAttempt.AttemptId}/answer", new { answer = "my private transcript" });
        Assert.Equal(HttpStatusCode.BadRequest, submittedSpeakingText.StatusCode);
        using var speakingComplete = await SendJsonAsync(learnerA, HttpMethod.Post,
            $"/api/v1/attempts/{speakingAttempt.AttemptId}/complete", body: null);
        Assert.Equal(HttpStatusCode.OK, speakingComplete.StatusCode);
        var speakingResult = await speakingComplete.Content.ReadFromJsonAsync<SpeakingPracticeResult>();
        Assert.True(speakingResult!.PracticeOnly);
        Assert.Null(speakingResult.Score);
        using var speakingReplay = await SendJsonAsync(learnerA, HttpMethod.Post,
            $"/api/v1/attempts/{speakingAttempt.AttemptId}/complete", body: null);
        Assert.True((await speakingReplay.Content.ReadFromJsonAsync<SpeakingPracticeResult>())!.Replayed);
        var speakingHistoryA = await learnerA.GetFromJsonAsync<SpeakingHistoryResponse[]>("/api/v1/speaking/history");
        var speakingHistoryB = await learnerB.GetFromJsonAsync<SpeakingHistoryResponse[]>("/api/v1/speaking/history");
        Assert.Contains(speakingHistoryA!, item => item.Id == speakingAttempt.AttemptId);
        Assert.Empty(speakingHistoryB!);
        await using (var speakingScope = factory.Services.CreateAsyncScope())
        {
            var speakingDb = speakingScope.ServiceProvider.GetRequiredService<EchoaDbContext>();
            Assert.False(await speakingDb.ActivityAnswers.AnyAsync(item => item.AttemptId == speakingAttempt.AttemptId));
            Assert.False(await speakingDb.LearningEvidence.AnyAsync(item => item.AttemptId == speakingAttempt.AttemptId));
            Assert.True(await speakingDb.ExperienceLedger.AnyAsync(item => item.AttemptId == speakingAttempt.AttemptId));
            Assert.False(await speakingDb.SkillEstimates.AnyAsync(item => item.LearnerId == learnerAId && item.Skill == Echoa.Domain.Learning.LearningSkill.Speaking));
        }

        using var forgot = await SendJsonAsync(learnerA, HttpMethod.Post, "/api/v1/auth/forgotPassword", new { email = emailA });
        Assert.Equal(HttpStatusCode.OK, forgot.StatusCode);
        var mailCountAfterKnownRequest = factory.EmailSender.Messages.Count;
        using var unknownForgot = await SendJsonAsync(learnerA, HttpMethod.Post, "/api/v1/auth/forgotPassword",
            new { email = $"missing-{Guid.NewGuid():N}@integration.echoa.local" });
        Assert.Equal(forgot.StatusCode, unknownForgot.StatusCode);
        Assert.Equal(mailCountAfterKnownRequest, factory.EmailSender.Messages.Count);
        var resetMessage = factory.EmailSender.Messages.Last(message => message.Subject.Contains("Reset", StringComparison.OrdinalIgnoreCase));
        var resetCode = resetMessage.LinkOrCode.Contains('?', StringComparison.Ordinal)
            ? QueryHelpers.ParseQuery(new Uri(new Uri("http://localhost"), resetMessage.LinkOrCode).Query)["code"].ToString()
            : resetMessage.LinkOrCode;
        Assert.False(string.IsNullOrWhiteSpace(resetCode));

        using var invalidReset = await SendJsonAsync(learnerA, HttpMethod.Post, "/api/v1/auth/resetPassword",
            new { email = emailA, resetCode = "invalid-token", newPassword = "EchoaIntegration9NewPass" });
        Assert.Equal(HttpStatusCode.BadRequest, invalidReset.StatusCode);
        await using (var crossAccountScope = factory.Services.CreateAsyncScope())
        {
            var manager = crossAccountScope.ServiceProvider.GetRequiredService<UserManager<EchoaUser>>();
            var learnerBAccount = await manager.FindByEmailAsync(emailB);
            Assert.NotNull(learnerBAccount);
            var learnerBResetCode = await manager.GeneratePasswordResetTokenAsync(learnerBAccount);
            using var crossAccountReset = await SendJsonAsync(learnerA, HttpMethod.Post, "/api/v1/auth/resetPassword",
                new { email = emailA, resetCode = learnerBResetCode, newPassword = "EchoaIntegration9NewPass" });
            Assert.Equal(HttpStatusCode.BadRequest, crossAccountReset.StatusCode);
        }

        using var reset = await SendJsonAsync(learnerA, HttpMethod.Post, "/api/v1/auth/resetPassword",
            new { email = emailA, resetCode, newPassword = "EchoaIntegration9NewPass" });
        Assert.Equal(HttpStatusCode.OK, reset.StatusCode);
        using var replayedReset = await SendJsonAsync(learnerA, HttpMethod.Post, "/api/v1/auth/resetPassword",
            new { email = emailA, resetCode, newPassword = "EchoaIntegration9AnotherPass" });
        Assert.Equal(HttpStatusCode.BadRequest, replayedReset.StatusCode);
        for (var index = 0; index < 28; index++)
        {
            using var withinLimit = await SendJsonAsync(learnerA, HttpMethod.Post, "/api/v1/auth/forgotPassword",
                new { email = $"rate-limit-{index}-{Guid.NewGuid():N}@integration.echoa.local" });
            Assert.Equal(HttpStatusCode.OK, withinLimit.StatusCode);
        }
        using var rateLimitedForgot = await SendJsonAsync(learnerA, HttpMethod.Post, "/api/v1/auth/forgotPassword",
            new { email = $"rate-limited-{Guid.NewGuid():N}@integration.echoa.local" });
        Assert.Equal(HttpStatusCode.TooManyRequests, rateLimitedForgot.StatusCode);

        using var oldPasswordClient = factory.CreateClient();
        var oldPasswordLogin = await SendJsonAsync(oldPasswordClient, HttpMethod.Post,
            "/api/v1/auth/login?useCookies=true", new { email = emailA, password = "EchoaIntegration9Pass" });
        Assert.Equal(HttpStatusCode.Unauthorized, oldPasswordLogin.StatusCode);

        using var newPasswordClient = factory.CreateClient();
        await LoginAsync(newPasswordClient, emailA, "EchoaIntegration9NewPass");
        using var logout = await SendJsonAsync(newPasswordClient, HttpMethod.Post, "/api/v1/auth/logout", body: null);
        Assert.Equal(HttpStatusCode.OK, logout.StatusCode);
        using var afterLogout = await newPasswordClient.GetAsync("/api/v1/me");
        Assert.Equal(HttpStatusCode.Unauthorized, afterLogout.StatusCode);
        using var exportAfterLogout = await newPasswordClient.GetAsync("/api/v1/me/export");
        Assert.Equal(HttpStatusCode.Unauthorized, exportAfterLogout.StatusCode);

        using var deletionClient = factory.CreateClient();
        await LoginAsync(deletionClient, emailA, "EchoaIntegration9NewPass");
        using var incorrectDeletion = await SendJsonAsync(deletionClient, HttpMethod.Delete, "/api/v1/me",
            new { password = "WrongPassword9" });
        Assert.Equal(HttpStatusCode.BadRequest, incorrectDeletion.StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await deletionClient.GetAsync("/api/v1/me")).StatusCode);
        using var deletion = await SendJsonAsync(deletionClient, HttpMethod.Delete, "/api/v1/me",
            new { password = "EchoaIntegration9NewPass" });
        Assert.Equal(HttpStatusCode.NoContent, deletion.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await deletionClient.GetAsync("/api/v1/me")).StatusCode);
        await using (var deletionVerificationScope = factory.Services.CreateAsyncScope())
        {
            var deletionDb = deletionVerificationScope.ServiceProvider.GetRequiredService<EchoaDbContext>();
            Assert.False(await deletionDb.Users.AnyAsync(item => item.Email == emailA));
            Assert.True(await deletionDb.Users.AnyAsync(item => item.Email == emailB));
            Assert.False(await deletionDb.ActivityAnswers.AnyAsync(item => item.LearnerId == learnerAId));
            Assert.False(await deletionDb.ActivityAttempts.AnyAsync(item => item.LearnerId == learnerAId));
            Assert.False(await deletionDb.LearningEvidence.AnyAsync(item => item.LearnerId == learnerAId));
            Assert.False(await deletionDb.ExperienceLedger.AnyAsync(item => item.LearnerId == learnerAId));
            Assert.False(await deletionDb.LearnerGoals.AnyAsync(item => item.LearnerId == learnerAId));
            Assert.False(await deletionDb.AchievementAwards.AnyAsync(item => item.LearnerId == learnerAId));
            Assert.False(await deletionDb.VocabularyReviewCards.AnyAsync(item => item.LearnerId == learnerAId));
            Assert.False(await deletionDb.VocabularyReviewRecords.AnyAsync(item => item.LearnerId == learnerAId));
            Assert.False(await deletionDb.DailyPlanItems.AnyAsync(item => item.LearnerId == learnerAId));
            Assert.False(await deletionDb.SkillEstimates.AnyAsync(item => item.LearnerId == learnerAId));
            Assert.False(await deletionDb.ProficiencyEstimates.AnyAsync(item => item.LearnerId == learnerAId));
        }
    }

    private static async Task CompleteActivityAsync(HttpClient client, string activityCode, string answer, Guid? dailyPlanItemId = null)
    {
        using var create = await SendJsonAsync(client, HttpMethod.Post,
            $"/api/v1/activities/{activityCode}/attempts", new { dailyPlanItemId },
            idempotencyKey: "adaptive-" + Guid.NewGuid().ToString("N"));
        Assert.Equal(HttpStatusCode.Created, create.StatusCode);
        var attempt = await create.Content.ReadFromJsonAsync<AttemptResponse>();
        Assert.NotNull(attempt);
        using var submitted = await SendJsonAsync(client, HttpMethod.Put,
            $"/api/v1/attempts/{attempt.AttemptId}/answer", new { answer });
        Assert.Equal(HttpStatusCode.OK, submitted.StatusCode);
        using var completed = await SendJsonAsync(client, HttpMethod.Post,
            $"/api/v1/attempts/{attempt.AttemptId}/complete", body: null);
        Assert.Equal(HttpStatusCode.OK, completed.StatusCode);
    }

    private static async Task<string> RegisterAndConfirmAsync(EchoaApiFactory factory, HttpClient client)
    {
        var email = $"owner-a-{Guid.NewGuid():N}@integration.echoa.local";
        using var registration = await SendJsonAsync(client, HttpMethod.Post, "/api/v1/auth/register",
            new { email, password = "EchoaIntegration9Pass", displayName = "Owner A", preferredUiLanguage = "pt-BR" });
        Assert.Equal(HttpStatusCode.OK, registration.StatusCode);

        using var unconfirmedClient = factory.CreateClient();
        var unconfirmedLogin = await SendJsonAsync(unconfirmedClient, HttpMethod.Post,
            "/api/v1/auth/login?useCookies=true", new { email, password = "EchoaIntegration9Pass" });
        Assert.Equal(HttpStatusCode.Unauthorized, unconfirmedLogin.StatusCode);

        using var resend = await SendJsonAsync(client, HttpMethod.Post, "/api/v1/auth/resendConfirmationEmail", new { email });
        Assert.Equal(HttpStatusCode.OK, resend.StatusCode);

        var message = factory.EmailSender.Messages.Last(item => item.Subject.Contains("confirm", StringComparison.OrdinalIgnoreCase));
        var confirmationUri = new Uri(new Uri("http://localhost"), message.LinkOrCode);
        using var confirmation = await client.GetAsync(confirmationUri.PathAndQuery);
        Assert.True(confirmation.StatusCode == HttpStatusCode.OK,
            $"Confirmation endpoint {confirmationUri.AbsolutePath} returned {(int)confirmation.StatusCode}.");
        await LoginAsync(client, email);
        var profile = await client.GetFromJsonAsync<ProfileResponse>("/api/v1/me");
        Assert.Equal("Owner A", profile!.DisplayName);
        return email;
    }

    private static string RequiredIsolatedTestConnectionString()
    {
        var connectionString = Environment.GetEnvironmentVariable("ECHOA_TEST_CONNECTION_STRING");
        if (string.IsNullOrWhiteSpace(connectionString))
            throw new InvalidOperationException("Set ECHOA_TEST_CONNECTION_STRING to the dedicated disposable echoa_integration_test database.");
        var database = new NpgsqlConnectionStringBuilder(connectionString).Database;
        if (!string.Equals(database, "echoa_integration_test", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("Integration tests reset only the dedicated echoa_integration_test database.");
        return connectionString;
    }

    private static async Task<string> CreateConfirmedLearnerAsync(IServiceProvider services, string prefix)
    {
        var manager = services.GetRequiredService<Microsoft.AspNetCore.Identity.UserManager<EchoaUser>>();
        var suffix = Guid.NewGuid().ToString("N");
        var email = $"{prefix}-{suffix}@integration.echoa.local";
        var user = new EchoaUser
        {
            UserName = email, Email = email, EmailConfirmed = true,
            DisplayName = prefix, PreferredUiLanguage = "pt-BR", LearningLanguage = "en"
        };
        var result = await manager.CreateAsync(user, "EchoaIntegration9Pass");
        Assert.True(result.Succeeded, string.Join(", ", result.Errors.Select(error => error.Code)));
        return email;
    }

    private static async Task LoginAsync(HttpClient client, string email, string password = "EchoaIntegration9Pass")
    {
        var csrf = await RequestCsrfAsync(client);
        using var response = await SendJsonAsync(client, HttpMethod.Post,
            "/api/v1/auth/login?useCookies=true", new { email, password }, csrfToken: csrf);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    private static async Task<string> RequestCsrfAsync(HttpClient client)
    {
        var response = await client.GetFromJsonAsync<CsrfResponse>("/api/v1/auth/csrf");
        Assert.NotNull(response?.RequestToken);
        return response.RequestToken;
    }

    private static async Task<HttpResponseMessage> SendJsonAsync(
        HttpClient client, HttpMethod method, string path, object? body,
        string? idempotencyKey = null, string? csrfToken = null)
    {
        csrfToken ??= await RequestCsrfAsync(client);
        using var request = new HttpRequestMessage(method, path);
        request.Headers.Add("X-CSRF-TOKEN", csrfToken);
        if (idempotencyKey is not null) request.Headers.Add("Idempotency-Key", idempotencyKey);
        if (body is not null) request.Content = JsonContent.Create(body);
        return await client.SendAsync(request);
    }

    private sealed class RastroStub : HttpMessageHandler
    {
        public const string Secret = "synthetic-rastro-key-for-test-not-a-real-secret";
        public HttpStatusCode Status { get; set; } = HttpStatusCode.OK;
        public List<string> Bodies { get; } = [];

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Assert.Equal("https://rastro.example/api/integracoes/echoa", request.RequestUri!.ToString());
            Assert.Equal($"Bearer {Secret}", request.Headers.Authorization!.ToString());
            Bodies.Add(await request.Content!.ReadAsStringAsync(cancellationToken));
            return new HttpResponseMessage(Status) { Content = JsonContent.Create(new { ok = true, sessionsCreated = 1, cardsCreated = 0 }) };
        }
    }

    private sealed record SongSessionResponse(Guid AttemptId, decimal? Score, int XpAwarded, bool Replayed, string? RastroStatus);
    private sealed record CsrfResponse(string RequestToken);
    private sealed record ProfileResponse(Guid Id, string DisplayName, string PreferredUiLanguage);
    private sealed record CardResponse(Guid Id);
    private sealed record DueCardResponse(Guid Id, string Term);
    private sealed record ReviewQueueResponse(IReadOnlyList<DueCardResponse> Cards);
    private sealed record ReviewResponse(bool Replayed);
    private sealed record AttemptResponse(Guid AttemptId);
    private sealed record TutorDialogueResponse(string Text, string Mode, bool ConversationPersisted, string? ScenarioId,
        int? NextTurn, bool Completed, string? StateToken);
    private sealed record TutorPersonalizedReply(string Text, bool Personalized);
    private sealed record AnswerResponse(bool IsCorrect, bool Replayed);
    private sealed record CompletionResponse(bool Replayed, int XpAwarded);
    private sealed record SpeakingPracticeResult(decimal? Score, bool PracticeOnly, bool Replayed);
    private sealed record SpeakingHistoryResponse(Guid Id, string? Title);
    private sealed record DashboardResponse(long TotalXp, int GameLevel, int StreakDays, IReadOnlyList<DashboardPlanResponse> DailyPlan);
    private sealed record DashboardPlanResponse(Guid Id, string? ActivityCode, string Status, int DurationMinutes);
    private sealed record StudyWeekResponse(DateOnly Today, IReadOnlyList<StudyDayResponse> Days);
    private sealed record StudyDayResponse(DateOnly Date, IReadOnlyList<StudyActivityResponse> Activities);
    private sealed record StudyActivityResponse(Guid Id, string Status, string ActivityCode);
    private sealed record AchievementResponse(string Code, string Name, string Description, DateTimeOffset? EarnedAt);
    private sealed record ProgressResponse(int TotalActivities, bool HistoryCapped, IReadOnlyList<ProgressSkillResponse> Skills);
    private sealed record ProgressSkillResponse(string Skill, decimal? Value, int EvidenceCount);
    private sealed record GoalsResponse(int? DailyMinutesTarget, int? WeeklyActiveDaysTarget, int DailyMinutesCompleted, int WeeklyActiveDaysCompleted, IReadOnlyList<string> ActiveDays);

    private sealed class EchoaApiFactory(string connectionString) : WebApplicationFactory<Program>
    {
        public RecordingEmailSender EmailSender { get; } = new();

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            builder.UseEnvironment("Development");
            builder.ConfigureTestServices(services =>
            {
                services.RemoveAll<IEmailSender<EchoaUser>>();
                services.AddSingleton<IEmailSender<EchoaUser>>(EmailSender);
            });
            builder.ConfigureAppConfiguration((_, configuration) => configuration.AddInMemoryCollection(
                new Dictionary<string, string?>
                {
                    ["ConnectionStrings:Echoa"] = connectionString,
                    ["Echoa:SeedDemoData"] = "false"
                }));
        }
    }

    private sealed class HostedAuthFactory(
        string connectionString,
        string keyPath,
        bool configure = true,
        bool requireConfirmedEmail = true,
        bool configureSmtp = true)
        : WebApplicationFactory<Program>
    {
        public const string TestGateway = "synthetic-gateway-key-for-test-not-a-real-secret";
        public RecordingEmailSender EmailSender { get; } = new("https://echoa.example");
        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            builder.UseEnvironment("Production");
            builder.ConfigureTestServices(services =>
            {
                services.RemoveAll<IEmailSender<EchoaUser>>();
                services.AddSingleton<IEmailSender<EchoaUser>>(EmailSender);
            });
            builder.ConfigureAppConfiguration((_, config) => config.AddInMemoryCollection(
                new Dictionary<string, string?>
                {
                    ["ConnectionStrings:Echoa"] = connectionString,
                    ["Echoa:HostedAuth:Enabled"] = "true",
                    ["Echoa:HostedAuth:RequireConfirmedEmail"] = requireConfirmedEmail.ToString(),
                    ["Echoa:HostedAuth:PublicOrigin"] = configure ? "https://echoa.example" : "",
                    ["Echoa:HostedAuth:KeyDirectory"] = keyPath,
                    ["Echoa:HostedAuth:GatewaySecret"] = configure ? TestGateway : "",
                    ["Echoa:HostedAuth:SmtpHost"] = configure && configureSmtp ? "smtp.echoa.example" : "",
                    ["Echoa:HostedAuth:SmtpUsername"] = configure && configureSmtp ? "synthetic" : "",
                    ["Echoa:HostedAuth:SmtpPassword"] = configure && configureSmtp ? "synthetic-placeholder" : "",
                    ["Echoa:HostedAuth:FromAddress"] = configure && configureSmtp ? "test@echoa.example" : "",
                }));
        }
    }

    private sealed class MissingDatabaseConfigurationFactory : WebApplicationFactory<Program>
    {
        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            builder.UseEnvironment("Development");
            builder.ConfigureAppConfiguration((_, configuration) => configuration.AddInMemoryCollection(
                new Dictionary<string, string?>
                {
                    ["ConnectionStrings:Echoa"] = "",
                    ["Echoa:SeedDemoData"] = "false"
                }));
        }
    }

    private sealed class OpenApiConfigurationFactory(bool enabled) : WebApplicationFactory<Program>
    {
        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            builder.UseEnvironment("Production");
            builder.ConfigureAppConfiguration((_, configuration) => configuration.AddInMemoryCollection(
                new Dictionary<string, string?>
                {
                    ["ConnectionStrings:Echoa"] = "Host=127.0.0.1;Database=unused;Username=unused;Password=unused",
                    ["Echoa:OpenApi:Enabled"] = enabled.ToString(),
                    ["Echoa:SeedDemoData"] = "false"
                }));
        }
    }

    private sealed class RecordingEmailSender(string? hostedOrigin = null) : IEmailSender<EchoaUser>
    {
        public ConcurrentQueue<RecordedMessage> Messages { get; } = new();

        public Task SendConfirmationLinkAsync(EchoaUser user, string email, string confirmationLink)
        {
            Messages.Enqueue(new RecordedMessage(email, "Confirm Echoa account", hostedOrigin is null
                ? WebUtility.HtmlDecode(confirmationLink)
                : Echoa.Api.HostedIdentityEmailSender.ConfirmationLink(hostedOrigin, confirmationLink)));
            return Task.CompletedTask;
        }

        public Task SendPasswordResetLinkAsync(EchoaUser user, string email, string resetLink)
        {
            Messages.Enqueue(new RecordedMessage(email, "Reset Echoa password", resetLink));
            return Task.CompletedTask;
        }

        public Task SendPasswordResetCodeAsync(EchoaUser user, string email, string resetCode)
        {
            Messages.Enqueue(new RecordedMessage(email, "Reset Echoa password", resetCode));
            return Task.CompletedTask;
        }
    }

    private sealed record RecordedMessage(string Recipient, string Subject, string LinkOrCode);
}
