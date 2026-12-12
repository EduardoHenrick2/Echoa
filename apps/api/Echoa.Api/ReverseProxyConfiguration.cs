using System.Net;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.Extensions.Configuration;

namespace Echoa.Api;

public static class ReverseProxyConfiguration
{
    public const string EnabledKey = "Echoa:ReverseProxy:Enabled";
    public const string KnownProxiesKey = "Echoa:ReverseProxy:KnownProxies";

    public static void Apply(IConfiguration configuration, ForwardedHeadersOptions options)
    {
        ArgumentNullException.ThrowIfNull(configuration);
        ArgumentNullException.ThrowIfNull(options);

        options.ForwardedHeaders = ForwardedHeaders.None;
        options.ForwardLimit = 1;
        options.RequireHeaderSymmetry = true;
        options.KnownProxies.Clear();
        options.KnownIPNetworks.Clear();

        var proxySection = configuration.GetSection(KnownProxiesKey);
        var configuredProxyValues = proxySection.GetChildren()
            .OrderBy(section => section.Key, StringComparer.Ordinal)
            .Select(section => section.Value)
            .ToArray();
        var enabled = configuration.GetValue<bool>(EnabledKey);

        if (!enabled)
        {
            if (proxySection.Exists())
            {
                throw new InvalidOperationException(
                    $"{EnabledKey} must be true when {KnownProxiesKey} is configured.");
            }

            return;
        }

        if (configuredProxyValues.Length == 0)
        {
            throw new InvalidOperationException(
                $"{KnownProxiesKey} must contain at least one exact IP address when {EnabledKey} is true.");
        }

        var configuredProxies = new HashSet<IPAddress>();
        foreach (var value in configuredProxyValues)
        {
            if (string.IsNullOrWhiteSpace(value)
                || !IPAddress.TryParse(value, out var address)
                || !string.Equals(address.ToString(), value, StringComparison.OrdinalIgnoreCase))
            {
                throw new InvalidOperationException(
                    $"Every value under {KnownProxiesKey} must be a canonical IP address; hostnames, CIDRs, and empty values are not accepted.");
            }

            var identity = address.IsIPv4MappedToIPv6 ? address.MapToIPv4() : address;
            if (!configuredProxies.Add(identity))
            {
                throw new InvalidOperationException($"{KnownProxiesKey} contains a duplicate IP address.");
            }
        }

        options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
        foreach (var address in configuredProxies)
        {
            options.KnownProxies.Add(address);
            if (address.AddressFamily == System.Net.Sockets.AddressFamily.InterNetwork)
            {
                options.KnownProxies.Add(address.MapToIPv6());
            }
        }
    }
}
