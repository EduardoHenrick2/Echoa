using System.Text.Json;
using System.Net;
using Echoa.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;

namespace Echoa.Infrastructure.Email;

/// <summary>Writes Identity links to a private local temp folder; never register outside Development.</summary>
public sealed class DevelopmentFileEmailSender : IEmailSender<EchoaUser>
{
    private static readonly string MailboxPath = Path.Combine(Path.GetTempPath(), "echoa-dev-mail");
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public Task SendConfirmationLinkAsync(EchoaUser user, string email, string confirmationLink) =>
        WriteAsync(email, "Confirm your Echoa account", confirmationLink);

    public Task SendPasswordResetLinkAsync(EchoaUser user, string email, string resetLink) =>
        WriteAsync(email, "Reset your Echoa password", resetLink);

    public Task SendPasswordResetCodeAsync(EchoaUser user, string email, string resetCode) =>
        WriteAsync(email, "Reset your Echoa password", resetCode);

    private static async Task WriteAsync(string recipient, string subject, string linkOrCode)
    {
        Directory.CreateDirectory(MailboxPath);
        var message = new DevelopmentEmail(DateTimeOffset.UtcNow, recipient, subject, WebUtility.HtmlDecode(linkOrCode));
        var fileName = $"{DateTimeOffset.UtcNow:yyyyMMddHHmmssfff}-{Guid.NewGuid():N}.json";
        var contents = JsonSerializer.Serialize(message, JsonOptions);
        await File.WriteAllTextAsync(Path.Combine(MailboxPath, fileName), contents);
    }

    private sealed record DevelopmentEmail(DateTimeOffset CreatedAt, string Recipient, string Subject, string LinkOrCode);
}
