using System.Net;
using Microsoft.AspNetCore.RateLimiting;
using System.Threading.RateLimiting;

namespace Echoa.Api;

public static class IdentityRateLimiting
{
    public const string PolicyName = "identity";
    public const string ClientIpHeaderName = "X-Echoa-Client-IP";
    public const string TrustedClientIpItemKey = "Echoa.TrustedGatewayClientIp";

    public static void Configure(RateLimiterOptions options)
    {
        options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
        options.AddPolicy(PolicyName, context => RateLimitPartition.GetFixedWindowLimiter(
            $"{GetClientIpKey(context)}:{GetEndpointKey(context)}",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 30,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
                AutoReplenishment = true
            }));
    }

    public static IPAddress? ParseCanonicalClientIp(string? value)
    {
        var trimmed = value?.Trim();
        if (string.IsNullOrEmpty(trimmed) || !IPAddress.TryParse(trimmed, out var address))
            return null;

        return address.IsIPv4MappedToIPv6 ? address.MapToIPv4() : address;
    }

    private static string GetClientIpKey(HttpContext context)
    {
        if (context.Items.TryGetValue(TrustedClientIpItemKey, out var trusted)
            && trusted is IPAddress trustedIp)
        {
            return trustedIp.ToString();
        }

        return context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
    }

    private static string GetEndpointKey(HttpContext context)
    {
        return context.GetEndpoint()?.DisplayName
            ?? context.Request.Path.Value?.ToUpperInvariant()
            ?? "/";
    }
}
