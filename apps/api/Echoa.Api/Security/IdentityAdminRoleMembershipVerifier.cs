using System.Security.Claims;
using Echoa.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;

namespace Echoa.Api.Security;

public interface IAdminRoleMembershipVerifier
{
    Task<bool> IsAdministratorAsync(ClaimsPrincipal principal);
}

public sealed class IdentityAdminRoleMembershipVerifier(UserManager<EchoaUser> users)
    : IAdminRoleMembershipVerifier
{
    public async Task<bool> IsAdministratorAsync(ClaimsPrincipal principal)
    {
        var user = await users.GetUserAsync(principal);
        return user is not null && await users.IsInRoleAsync(user, AdminAuthorization.Role);
    }
}
