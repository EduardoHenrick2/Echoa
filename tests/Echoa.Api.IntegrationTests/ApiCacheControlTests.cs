using System.Net;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;

namespace Echoa.Api.IntegrationTests;

public sealed class ApiCacheControlTests
{
    [Theory]
    [InlineData("/api/v1/health/live", HttpStatusCode.OK)]
    [InlineData("/api/v1/me", HttpStatusCode.Unauthorized)]
    public async Task ApiResponsesArePrivateAndNeverStored(string path, HttpStatusCode expectedStatus)
    {
        await using var factory = new CachePolicyApiFactory();
        using var client = factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost")
        });

        using var response = await client.GetAsync(path);

        Assert.Equal(expectedStatus, response.StatusCode);
        Assert.NotNull(response.Headers.CacheControl);
        Assert.True(response.Headers.CacheControl.Private);
        Assert.True(response.Headers.CacheControl.NoStore);
    }

    private sealed class CachePolicyApiFactory : WebApplicationFactory<Program>
    {
        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            builder.UseEnvironment("Production");
            builder.ConfigureAppConfiguration((_, configuration) => configuration.AddInMemoryCollection(
                new Dictionary<string, string?>
                {
                    ["ConnectionStrings:Echoa"] = "Host=127.0.0.1;Database=unused;Username=unused;Password=unused",
                    ["Echoa:SeedDemoData"] = "false"
                }));
        }
    }
}
