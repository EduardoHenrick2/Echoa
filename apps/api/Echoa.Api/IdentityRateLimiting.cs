using Microsoft.AspNetCore.RateLimiting;
using System.Threading.RateLimiting;

namespace Echoa.Api;

public static class IdentityRateLimiting
{
    public const string PolicyName = "identity";

    public static void Configure(RateLimiterOptions options)
    {
        options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
        options.AddPolicy(PolicyName, context => RateLimitPartition.GetFixedWindowLimiter(
            $"{context.Connection.RemoteIpAddress?.ToString() ?? "unknown"}:{GetEndpointKey(context)}",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 30,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
                AutoReplenishment = true
            }));
    }

    private static string GetEndpointKey(HttpContext context)
    {
        return context.GetEndpoint()?.DisplayName
            ?? context.Request.Path.Value?.ToUpperInvariant()
            ?? "/";
    }
}
