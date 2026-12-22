using System.Net;
using System.Security.Cryptography;
using System.Text;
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

    [Fact]
    public async Task DistinctClientIpsBehindTrustedGatewayDoNotShareARateLimitPartition()
    {
        const string gatewaySecret = "synthetic-gateway-secret-for-rate-limit-test-1234";
        var gatewayDigest = SHA256.HashData(Encoding.UTF8.GetBytes(gatewaySecret));
        var sharedProxyIp = IPAddress.Parse("10.0.0.5");

        await using var application = await CreateGatewayPipelineAsync(gatewayDigest, sharedProxyIp);
        using var client = application.GetTestClient();

        for (var requestIndex = 0; requestIndex < 30; requestIndex++)
        {
            using var response = await SendAsync(client, gatewaySecret, "198.51.100.10");
            Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        }

        using var exhaustedFirstClient = await SendAsync(client, gatewaySecret, "198.51.100.10");
        Assert.Equal(HttpStatusCode.TooManyRequests, exhaustedFirstClient.StatusCode);

        using var secondClient = await SendAsync(client, gatewaySecret, "203.0.113.20");
        Assert.Equal(HttpStatusCode.NoContent, secondClient.StatusCode);
    }

    [Fact]
    public async Task ForgedClientIpWithoutValidGatewaySecretFallsBackToRemoteIp()
    {
        const string gatewaySecret = "synthetic-gateway-secret-for-rate-limit-test-1234";
        var gatewayDigest = SHA256.HashData(Encoding.UTF8.GetBytes(gatewaySecret));
        var directIp = IPAddress.Parse("192.0.2.50");

        await using var application = await CreateGatewayPipelineAsync(gatewayDigest, directIp);
        using var client = application.GetTestClient();

        for (var requestIndex = 0; requestIndex < 30; requestIndex++)
        {
            using var response = await SendAsync(client, suppliedSecret: "wrong-secret-000000000000000000000000", $"198.51.100.{requestIndex + 1}");
            Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        }

        using var throttled = await SendAsync(client, suppliedSecret: null, "203.0.113.99");
        Assert.Equal(HttpStatusCode.TooManyRequests, throttled.StatusCode);
    }

    private static async Task<WebApplication> CreateGatewayPipelineAsync(byte[] gatewayDigest, IPAddress remoteIp)
    {
        var builder = WebApplication.CreateBuilder();
        builder.WebHost.UseTestServer();
        builder.Services.AddRateLimiter(IdentityRateLimiting.Configure);

        var application = builder.Build();
        application.Use(async (context, next) =>
        {
            context.Connection.RemoteIpAddress = remoteIp;
            var supplied = context.Request.Headers["X-Echoa-Gateway"];
            if (supplied.Count == 1 && supplied[0] is { Length: >= 32 and <= 256 } secret &&
                CryptographicOperations.FixedTimeEquals(gatewayDigest, SHA256.HashData(Encoding.UTF8.GetBytes(secret))))
            {
                var suppliedClientIp = context.Request.Headers[IdentityRateLimiting.ClientIpHeaderName];
                if (suppliedClientIp.Count == 1
                    && IdentityRateLimiting.ParseCanonicalClientIp(suppliedClientIp[0]) is { } clientIp)
                {
                    context.Items[IdentityRateLimiting.TrustedClientIpItemKey] = clientIp;
                }
            }
            await next();
        });
        application.UseRouting();
        application.UseRateLimiter();
        application.MapPost("/api/v1/auth/login", () => Results.NoContent())
            .RequireRateLimiting(IdentityRateLimiting.PolicyName);
        await application.StartAsync();
        return application;
    }

    private static Task<HttpResponseMessage> SendAsync(HttpClient client, string? suppliedSecret, string clientIp)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, "/api/v1/auth/login");
        if (suppliedSecret is not null) request.Headers.Add("X-Echoa-Gateway", suppliedSecret);
        request.Headers.Add(IdentityRateLimiting.ClientIpHeaderName, clientIp);
        return client.SendAsync(request);
    }
}
