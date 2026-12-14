using System.Net.Mail;
using Npgsql;

namespace Echoa.Api;

public sealed class HostedAuthOptions
{
    public bool Enabled { get; set; }
    public bool OwnerLoginOnly { get; set; }
    public string OwnerEmail { get; set; } = "";
    public bool PreviewLoginOnly { get; set; }
    public DateTimeOffset? PreviewLoginUntil { get; set; }
    public string GatewaySecret { get; set; } = "";
    public string PublicOrigin { get; set; } = "";
    public string KeyDirectory { get; set; } = "";
    public bool PersistKeysInPostgres { get; set; }
    public string KeyCertificatePfxBase64 { get; set; } = "";
    public string KeyCertificatePassword { get; set; } = "";
    public string SmtpHost { get; set; } = "";
    public int SmtpPort { get; set; } = 587;
    public string SmtpUsername { get; set; } = "";
    public string SmtpPassword { get; set; } = "";
    public string FromAddress { get; set; } = "";

    public bool HasPublicOrigin() =>
        Uri.TryCreate(PublicOrigin, UriKind.Absolute, out var origin) &&
        origin.Scheme == Uri.UriSchemeHttps &&
        origin.AbsolutePath == "/" && string.IsNullOrEmpty(origin.UserInfo) &&
        string.IsNullOrEmpty(origin.Query) && string.IsNullOrEmpty(origin.Fragment);

    public bool HasKeyDirectory() => Path.IsPathFullyQualified(KeyDirectory) && Directory.Exists(KeyDirectory);

    public bool HasGatewaySecret() => GatewaySecret.Length >= 32 && GatewaySecret.Length <= 256 &&
        GatewaySecret.All(character => character is > ' ' and <= '~');

    public bool HasIsolatedPreviewDatabase(string? environment, string? connectionString)
    {
        if (environment != "preview" || !PersistKeysInPostgres || string.IsNullOrWhiteSpace(connectionString))
            return false;
        try
        {
            var connection = new NpgsqlConnectionStringBuilder(connectionString);
            return connection.Database == "echoa_preview" && connection.Username == "echoa_preview_runtime";
        }
        catch (ArgumentException) { return false; }
    }

    public bool HasOwnerLoginSettings(string? environment, string? connectionString)
    {
        if (environment != "production" || PreviewLoginOnly || !PersistKeysInPostgres ||
            !string.Equals(PublicOrigin, "https://echoa-two.vercel.app", StringComparison.Ordinal) ||
            !MailAddress.TryCreate(OwnerEmail, out var owner) || owner.Address != OwnerEmail ||
            string.IsNullOrWhiteSpace(connectionString)) return false;
        try
        {
            var connection = new NpgsqlConnectionStringBuilder(connectionString);
            return connection.Database == "echoa" && connection.Username == "echoa_runtime";
        }
        catch (ArgumentException) { return false; }
    }

    public bool HasSmtpSettings() =>
        Uri.CheckHostName(SmtpHost) != UriHostNameType.Unknown &&
        SmtpPort is > 0 and <= 65535 &&
        !string.IsNullOrWhiteSpace(SmtpUsername) && !string.IsNullOrWhiteSpace(SmtpPassword) &&
        MailAddress.TryCreate(FromAddress, out var sender) && sender.Address == FromAddress;
}
