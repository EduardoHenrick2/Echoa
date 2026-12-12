using System.Security.Claims;
using Echoa.Api.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.DependencyInjection;

namespace Echoa.Api.IntegrationTests;

public sealed class AdminAuthorizationPolicyTests
{
    [Fact]
    public async Task AdminPolicy_AllowsOnlyAuthenticatedAdminRole()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddEchoaAdminAuthorization();
        using var provider = services.BuildServiceProvider();
        var authorization = provider.GetRequiredService<IAuthorizationService>();

        var anonymous = new ClaimsPrincipal(new ClaimsIdentity());
        var learner = Principal("Learner");
        var administrator = Principal(AdminAuthorization.Role);

        Assert.False((await authorization.AuthorizeAsync(anonymous, null, AdminAuthorization.Policy)).Succeeded);
        Assert.False((await authorization.AuthorizeAsync(learner, null, AdminAuthorization.Policy)).Succeeded);
        Assert.True((await authorization.AuthorizeAsync(administrator, null, AdminAuthorization.Policy)).Succeeded);
    }

    private static ClaimsPrincipal Principal(string role) => new(new ClaimsIdentity(
    [
        new Claim(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()),
        new Claim(ClaimTypes.Role, role)
    ], authenticationType: "test"));
}
