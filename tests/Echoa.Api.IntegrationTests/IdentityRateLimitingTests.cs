using System.Net;
using Echoa.Api;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

namespace Echoa.Api.IntegrationTests;

public sealed class IdentityRateLimitingTests
{
    [Fact]
    public async Task CaseVariantsOfAnIdentityRouteShareOneRateLimitPartition()
    {
        var builder = WebApplication.CreateBuilder();
        builder.WebHost.UseTestServer();
        builder.Services.AddRateLimiter(IdentityRateLimiting.Configure);

        await using var application = builder.Build();
        application.UseRouting();
        application.UseRateLimiter();
        application.MapPost("/api/v1/auth/forgotPassword", () => Results.NoContent())
            .RequireRateLimiting(IdentityRateLimiting.PolicyName);
        await application.StartAsync();

        using var client = application.GetTestClient();
        for (var requestIndex = 0; requestIndex < 30; requestIndex++)
        {
            using var response = await client.PostAsync("/api/v1/auth/forgotPassword", content: null);
            Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        }

        using var caseVariant = await client.PostAsync("/API/V1/AUTH/FORGOTPASSWORD", content: null);

        Assert.Equal(HttpStatusCode.TooManyRequests, caseVariant.StatusCode);
    }
}
