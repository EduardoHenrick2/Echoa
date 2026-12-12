using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Threading.RateLimiting;
using Echoa.Api;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.HttpsPolicy;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Echoa.Api.IntegrationTests;

public sealed class ReverseProxyConfigurationTests
{
    [Fact]
    public void ForwardedHeadersAreDisabledWithoutExplicitProxyConfiguration()
    {
        var options = new ForwardedHeadersOptions();

        ReverseProxyConfiguration.Apply(new ConfigurationBuilder().Build(), options);

        Assert.Equal(ForwardedHeaders.None, options.ForwardedHeaders);
        Assert.Empty(options.KnownProxies);
        Assert.Empty(options.KnownIPNetworks);
    }

    [Fact]
    public void EnablingForwardedHeadersWithoutTrustedProxiesFailsClosed()
    {
        var options = new ForwardedHeadersOptions();

        var exception = Assert.Throws<InvalidOperationException>(() =>
            ReverseProxyConfiguration.Apply(CreateConfiguration(enabled: true), options));

        Assert.Contains(ReverseProxyConfiguration.KnownProxiesKey, exception.Message);
        Assert.Equal(ForwardedHeaders.None, options.ForwardedHeaders);
    }

    [Theory]
    [InlineData("localhost")]
    [InlineData("10.0.0.1/24")]
    [InlineData("10.0.0.999")]
    [InlineData("")]
    public void NonCanonicalOrNonIpProxyValuesFailClosed(string proxy)
    {
        var options = new ForwardedHeadersOptions();

        var exception = Assert.Throws<InvalidOperationException>(() =>
            ReverseProxyConfiguration.Apply(CreateConfiguration(enabled: true, proxy), options));

        Assert.Contains(ReverseProxyConfiguration.KnownProxiesKey, exception.Message);
        Assert.Equal(ForwardedHeaders.None, options.ForwardedHeaders);
    }

    [Fact]
    public void ProxyAddressesCannotBeConfiguredWhileForwardingIsDisabled()
    {
        var options = new ForwardedHeadersOptions();

        Assert.Throws<InvalidOperationException>(() =>
            ReverseProxyConfiguration.Apply(CreateConfiguration(enabled: false, "10.0.0.1"), options));

        Assert.Equal(ForwardedHeaders.None, options.ForwardedHeaders);
    }

    [Fact]
    public void EnabledConfigurationTrustsOnlyExactProxiesAndOneSymmetricHop()
    {
        var options = new ForwardedHeadersOptions();

        ReverseProxyConfiguration.Apply(CreateConfiguration(enabled: true, "10.0.0.1", "2001:db8::1"), options);

        Assert.Equal(ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto, options.ForwardedHeaders);
        Assert.Equal(1, options.ForwardLimit);
        Assert.True(options.RequireHeaderSymmetry);
        Assert.Equal(3, options.KnownProxies.Count);
        Assert.Contains(IPAddress.Parse("10.0.0.1"), options.KnownProxies);
        Assert.Contains(IPAddress.Parse("::ffff:10.0.0.1"), options.KnownProxies);
        Assert.Contains(IPAddress.Parse("2001:db8::1"), options.KnownProxies);
        Assert.Empty(options.KnownIPNetworks);
    }

    [Theory]
    [InlineData("10.0.0.1", "10.0.0.1")]
    [InlineData("10.0.0.1", "::ffff:10.0.0.1")]
    [InlineData("::ffff:10.0.0.1", "10.0.0.1")]
    [InlineData("::ffff:10.0.0.1", "::ffff:10.0.0.1")]
    public async Task Ipv4AndMappedIpv6ProxyAddressesAreEquivalent(string configuredProxy, string remoteAddress)
    {
        var configuration = CreateConfiguration(enabled: true, configuredProxy);
        var observed = await SendThroughProxyAsync(configuration, IPAddress.Parse(remoteAddress));

        Assert.Equal("198.51.100.20", observed.RemoteIp);
        Assert.Equal("https", observed.Scheme);
    }

    [Fact]
    public void DuplicateIpv4AndMappedProxyAddressesAreRejected()
    {
        var options = new ForwardedHeadersOptions();

        var exception = Assert.Throws<InvalidOperationException>(() =>
            ReverseProxyConfiguration.Apply(
                CreateConfiguration(enabled: true, "10.0.0.1", "::ffff:10.0.0.1"), options));

        Assert.Contains("duplicate", exception.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task ForwardedHeadersAreAcceptedOnlyFromAConfiguredProxy()
    {
        var configuration = CreateConfiguration(enabled: true, "10.0.0.1");
        var trusted = await SendThroughProxyAsync(configuration, IPAddress.Parse("::ffff:10.0.0.1"));
        var untrusted = await SendThroughProxyAsync(configuration, IPAddress.Parse("10.0.0.2"));

        Assert.Equal("198.51.100.20", trusted.RemoteIp);
        Assert.Equal("https", trusted.Scheme);
        Assert.Equal("localhost", trusted.Host);
        Assert.Equal("10.0.0.2", untrusted.RemoteIp);
        Assert.Equal("http", untrusted.Scheme);
        Assert.Equal("localhost", untrusted.Host);
    }

    [Fact]
    public async Task AsymmetricForwardedHeadersAreIgnored()
    {
        var configuration = CreateConfiguration(enabled: true, "10.0.0.1");
        var observed = await SendThroughProxyAsync(
            configuration,
            IPAddress.Parse("10.0.0.1"),
            forwardedFor: "198.51.100.20, 203.0.113.9",
            forwardedProto: "https");

        Assert.Equal("10.0.0.1", observed.RemoteIp);
        Assert.Equal("http", observed.Scheme);
    }

    [Fact]
    public async Task ForwardLimitProcessesOnlyTheRightmostSingleHop()
    {
        var configuration = CreateConfiguration(enabled: true, "10.0.0.1");
        var observed = await SendThroughProxyAsync(
            configuration,
            IPAddress.Parse("10.0.0.1"),
            forwardedFor: "198.51.100.20, 203.0.113.9",
            forwardedProto: "https, http");

        Assert.Equal("203.0.113.9", observed.RemoteIp);
        Assert.Equal("http", observed.Scheme);
    }

    [Fact]
    public async Task ForwardedHeadersAreIgnoredWhenProxyTrustIsNotConfigured()
    {
        var configuration = new ConfigurationBuilder().Build();
        var observed = await SendThroughProxyAsync(configuration, IPAddress.Loopback);

        Assert.Equal("127.0.0.1", observed.RemoteIp);
        Assert.Equal("http", observed.Scheme);
        Assert.Equal("localhost", observed.Host);
    }

    [Fact]
    public async Task ApiUsesTrustedForwardedIdentityBeforeHttpsRedirectionAndRateLimiting()
    {
        var configuration = CreateConfiguration(enabled: true, "10.0.0.1", "10.0.0.2");
        await using var application = await CreateOrderedPipelineAsync(configuration);
        using var client = application.GetTestClient();

        using var first = await SendThroughPipelineAsync(client, "10.0.0.1");
        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        var observed = await first.Content.ReadFromJsonAsync<ObservedRequest>();
        Assert.NotNull(observed);
        Assert.Equal("198.51.100.20", observed.RemoteIp);
        Assert.Equal("https", observed.Scheme);
        Assert.Equal("localhost", observed.Host);

        using var second = await SendThroughPipelineAsync(client, "10.0.0.2");
        Assert.Equal(HttpStatusCode.TooManyRequests, second.StatusCode);
    }

    [Fact]
    public async Task UntrustedForwardedSchemeDoesNotBypassHttpsRedirection()
    {
        var configuration = CreateConfiguration(enabled: true, "10.0.0.1");
        await using var application = await CreateOrderedPipelineAsync(configuration);
        using var client = application.GetTestClient();

        using var response = await SendThroughPipelineAsync(client, "10.0.0.2");

        Assert.Equal(HttpStatusCode.TemporaryRedirect, response.StatusCode);
        Assert.Equal("https://localhost/", response.Headers.Location?.ToString());
    }

    [Fact]
    public void ApiStartupRejectsEnabledProxyConfigurationWithoutKnownProxies()
    {
        using var factory = new MissingProxyConfigurationFactory();

        var exception = Assert.ThrowsAny<Exception>(() => factory.CreateClient());

        Assert.Contains(ReverseProxyConfiguration.KnownProxiesKey, exception.ToString());
    }

    private static IConfiguration CreateConfiguration(bool enabled, params string[] proxies)
    {
        var values = new Dictionary<string, string?>
        {
            [ReverseProxyConfiguration.EnabledKey] = enabled.ToString()
        };
        for (var index = 0; index < proxies.Length; index++)
        {
            values[$"{ReverseProxyConfiguration.KnownProxiesKey}:{index}"] = proxies[index];
        }

        return new ConfigurationBuilder().AddInMemoryCollection(values).Build();
    }

    private static async Task<ObservedRequest> SendThroughProxyAsync(
        IConfiguration configuration,
        IPAddress immediateRemoteAddress,
        string forwardedFor = "198.51.100.20",
        string forwardedProto = "https")
    {
        var builder = WebApplication.CreateBuilder();
        builder.WebHost.UseTestServer();
        builder.Services.AddOptions<ForwardedHeadersOptions>()
            .Configure(options => ReverseProxyConfiguration.Apply(configuration, options));

        await using var application = builder.Build();
        application.Use(async (context, next) =>
        {
            context.Connection.RemoteIpAddress = immediateRemoteAddress;
            await next();
        });
        application.UseForwardedHeaders();
        application.Run(async context =>
        {
            var observed = new ObservedRequest(
                context.Connection.RemoteIpAddress?.ToString(),
                context.Request.Scheme,
                context.Request.Host.ToString());
            await context.Response.WriteAsync(JsonSerializer.Serialize(observed));
        });

        await application.StartAsync();
        using var client = application.GetTestClient();
        using var request = new HttpRequestMessage(HttpMethod.Get, "/");
        request.Headers.TryAddWithoutValidation("X-Forwarded-For", forwardedFor);
        request.Headers.TryAddWithoutValidation("X-Forwarded-Proto", forwardedProto);
        request.Headers.TryAddWithoutValidation("X-Forwarded-Host", "attacker.invalid");
        using var response = await client.SendAsync(request);
        response.EnsureSuccessStatusCode();

        return await response.Content.ReadFromJsonAsync<ObservedRequest>()
            ?? throw new InvalidOperationException("Test server returned no request observation.");
    }

    private static async Task<WebApplication> CreateOrderedPipelineAsync(IConfiguration configuration)
    {
        var builder = WebApplication.CreateBuilder();
        builder.WebHost.UseTestServer();
        builder.Services.Configure<HttpsRedirectionOptions>(options => options.HttpsPort = 443);
        builder.Services.AddOptions<ForwardedHeadersOptions>()
            .Configure(options => ReverseProxyConfiguration.Apply(configuration, options));
        builder.Services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.AddPolicy("by-client-ip", context => RateLimitPartition.GetFixedWindowLimiter(
                $"{context.Connection.RemoteIpAddress?.ToString() ?? "unknown"}:{context.Request.Path}",
                _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = 1,
                    Window = TimeSpan.FromMinutes(1),
                    QueueLimit = 0,
                    AutoReplenishment = false
                }));
        });

        var application = builder.Build();
        application.UseRouting();
        application.Use(async (context, next) =>
        {
            if (IPAddress.TryParse(context.Request.Headers["X-Test-Remote"].ToString(), out var remoteAddress))
            {
                context.Connection.RemoteIpAddress = remoteAddress;
            }

            await next();
        });
        application.UseForwardedHeaders();
        application.UseHttpsRedirection();
        application.UseRateLimiter();
        application.MapGet("/", (HttpContext context) => Results.Json(new ObservedRequest(
            context.Connection.RemoteIpAddress?.ToString(),
            context.Request.Scheme,
            context.Request.Host.ToString())))
            .RequireRateLimiting("by-client-ip");

        await application.StartAsync();
        return application;
    }

    private static async Task<HttpResponseMessage> SendThroughPipelineAsync(HttpClient client, string proxyAddress)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, "/");
        request.Headers.TryAddWithoutValidation("X-Test-Remote", proxyAddress);
        request.Headers.TryAddWithoutValidation("X-Forwarded-For", "198.51.100.20");
        request.Headers.TryAddWithoutValidation("X-Forwarded-Proto", "https");
        return await client.SendAsync(request);
    }

    private sealed class MissingProxyConfigurationFactory : WebApplicationFactory<Program>
    {
        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            builder.UseEnvironment("Production");
            builder.ConfigureAppConfiguration((_, configuration) => configuration.AddInMemoryCollection(
                new Dictionary<string, string?>
                {
                    ["ConnectionStrings:Echoa"] = "Host=127.0.0.1;Database=unused;Username=unused;Password=unused",
                    ["Echoa:SeedDemoData"] = "false",
                    [ReverseProxyConfiguration.EnabledKey] = "true"
                }));
        }
    }

    private sealed record ObservedRequest(string? RemoteIp, string Scheme, string Host);
}
