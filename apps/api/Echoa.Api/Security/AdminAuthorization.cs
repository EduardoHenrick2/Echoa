namespace Echoa.Api.Security;

using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.DependencyInjection;

/// <summary>Central names for server-managed admin authorization. No route grants access until it requires this policy.</summary>
public static class AdminAuthorization
{
    public const string Role = "Admin";
    public const string Policy = "EchoaAdmin";

    public static IServiceCollection AddEchoaAdminAuthorization(this IServiceCollection services)
    {
        services.AddScoped<IAdminRoleMembershipVerifier, IdentityAdminRoleMembershipVerifier>();
        services.AddScoped<IAuthorizationHandler, AdminRoleMembershipAuthorizationHandler>();
        services.AddAuthorizationBuilder()
            .AddPolicy(Policy, policy => policy
                .RequireAuthenticatedUser()
                .RequireRole(Role)
                .AddRequirements(new AdminRoleMembershipRequirement()));
        return services;
    }
}

public sealed class AdminRoleMembershipRequirement : IAuthorizationRequirement { }

public sealed class AdminRoleMembershipAuthorizationHandler(IAdminRoleMembershipVerifier verifier)
    : AuthorizationHandler<AdminRoleMembershipRequirement>
{
    protected override async Task HandleRequirementAsync(
        AuthorizationHandlerContext context,
        AdminRoleMembershipRequirement requirement)
    {
        if (await verifier.IsAdministratorAsync(context.User))
            context.Succeed(requirement);
    }
}
