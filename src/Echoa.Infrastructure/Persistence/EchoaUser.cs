using Microsoft.AspNetCore.Identity;

namespace Echoa.Infrastructure.Persistence;

public sealed class EchoaUser : IdentityUser<Guid>
{
    public string DisplayName { get; set; } = string.Empty;
    public string PreferredUiLanguage { get; set; } = "pt-BR";
    public string LearningLanguage { get; set; } = "en";
    public bool IsDemo { get; set; }
}
