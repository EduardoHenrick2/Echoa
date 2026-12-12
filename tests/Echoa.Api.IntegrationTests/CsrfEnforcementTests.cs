using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;

namespace Echoa.Api.IntegrationTests;

public sealed class CsrfEnforcementTests
{
    [Fact]
    public async Task IdentityMutationWithoutRequestTokenIsRejectedBeforeEndpointExecution()
    {
        await using var factory = new CsrfApiFactory();
        using var client = factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("http://localhost")
        });
        using var response = await client.PostAsync("/api/v1/auth/not-a-route", content: null);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<CsrfError>();
        Assert.Equal("invalid_csrf_token", body?.Error);
    }

    [Fact]
    public async Task MutationWithIssuedRequestTokenPassesCsrfValidation()
    {
        await using var factory = new CsrfApiFactory();
        using var client = factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("http://localhost")
        });
        var token = await client.GetFromJsonAsync<CsrfToken>("/api/v1/auth/csrf");
        Assert.False(string.IsNullOrWhiteSpace(token?.RequestToken));

        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/v1/auth/not-a-route");
        request.Headers.Add("X-CSRF-TOKEN", token!.RequestToken);
        using var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    private sealed class CsrfApiFactory : WebApplicationFactory<Program>
    {
        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            builder.UseEnvironment("Development");
            builder.ConfigureAppConfiguration((_, configuration) => configuration.AddInMemoryCollection(
                new Dictionary<string, string?>
                {
                    ["ConnectionStrings:Echoa"] = "Host=127.0.0.1;Database=unused;Username=unused;Password=unused",
                    ["Echoa:SeedDemoData"] = "false"
                }));
        }
    }

    private sealed record CsrfToken(string? RequestToken);
    private sealed record CsrfError(string? Error);
}
