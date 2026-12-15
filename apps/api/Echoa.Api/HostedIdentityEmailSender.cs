using System.Net;
using System.Net.Mail;
using Echoa.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.Options;

namespace Echoa.Api;

/// <summary>Sends only Identity mail via authenticated SMTP with mandatory STARTTLS.</summary>
public sealed class HostedIdentityEmailSender(
    IOptions<HostedAuthOptions> configuration,
    ILogger<HostedIdentityEmailSender> logger) : IEmailSender<EchoaUser>
{
    public Task SendConfirmationLinkAsync(EchoaUser user, string email, string confirmationLink) =>
        SendAsync(email, "Confirme seu e-mail no Echoa",
            $"Abra este link para confirmar sua conta:\n{ConfirmationLink(configuration.Value.PublicOrigin, confirmationLink)}");

    // Identity uses reset codes for Echoa's password form. Do not send backend URLs as fallbacks.
    public Task SendPasswordResetLinkAsync(EchoaUser user, string email, string resetLink) =>
        SendPasswordResetCodeAsync(user, email, ResetCode(resetLink));

    public Task SendPasswordResetCodeAsync(EchoaUser user, string email, string resetCode) =>
        SendAsync(email, "Recupere sua senha do Echoa",
            $"Na tela de recuperação do Echoa, informe o código abaixo. Se não pediu a troca, ignore esta mensagem.\n\n{WebUtility.HtmlDecode(resetCode)}");

    public static string ConfirmationLink(string publicOrigin, string internalLink)
    {
        if (!Uri.TryCreate(WebUtility.HtmlDecode(internalLink), UriKind.Absolute, out var uri) ||
            uri.AbsolutePath != "/api/v1/auth/confirmEmail")
            throw new InvalidOperationException("Invalid Identity confirmation link.");

        var query = QueryHelpers.ParseQuery(uri.Query);
        if (!query.TryGetValue("userId", out var userId) || userId.Count != 1 ||
            !Guid.TryParse(userId[0], out _) ||
            !query.TryGetValue("code", out var code) || code.Count != 1 || string.IsNullOrWhiteSpace(code[0]))
            throw new InvalidOperationException("Invalid Identity confirmation parameters.");

        var destination = new Uri(new Uri(publicOrigin), "/api/echoa/auth/confirmEmail");
        return QueryHelpers.AddQueryString(destination.AbsoluteUri,
            new Dictionary<string, string?> { ["userId"] = userId[0], ["code"] = code[0] });
    }

    private static string ResetCode(string link)
    {
        if (Uri.TryCreate(WebUtility.HtmlDecode(link), UriKind.Absolute, out var uri))
        {
            var query = QueryHelpers.ParseQuery(uri.Query);
            if (query.TryGetValue("resetCode", out var code) && code.Count == 1 && !string.IsNullOrWhiteSpace(code[0]))
                return code[0]!;
        }
        throw new InvalidOperationException("Invalid Identity reset link.");
    }

    private async Task SendAsync(string recipient, string subject, string body)
    {
        var options = configuration.Value;
        if (!options.HasSmtpSettings())
        {
            logger.LogWarning("Echoa Identity email delivery skipped because SMTP is not configured.");
            return;
        }
        using var client = new SmtpClient(options.SmtpHost, options.SmtpPort)
        {
            EnableSsl = true,
            UseDefaultCredentials = false,
            Credentials = new NetworkCredential(options.SmtpUsername, options.SmtpPassword),
        };
        using var message = new MailMessage(options.FromAddress, recipient, subject, body);
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(15));
        try { await client.SendMailAsync(message, timeout.Token); }
        catch (Exception exception) when (exception is SmtpException or OperationCanceledException)
        {
            // Do not distinguish known from unknown accounts on public recovery/resend routes.
            // SMTP exceptions may identify a recipient, so never include the exception or message.
            logger.LogWarning("Echoa Identity email delivery failed. Check SMTP availability and configuration.");
        }
    }
}
