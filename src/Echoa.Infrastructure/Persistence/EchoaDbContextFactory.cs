using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Echoa.Infrastructure.Persistence;

public sealed class EchoaDbContextFactory : IDesignTimeDbContextFactory<EchoaDbContext>
{
    public EchoaDbContext CreateDbContext(string[] args)
    {
        var connectionString = Environment.GetEnvironmentVariable("ECHOA_CONNECTION_STRING")
            ?? "Host=localhost;Database=echoa;Username=echoa_dev;Password=design-time-only";
        var options = new DbContextOptionsBuilder<EchoaDbContext>()
            .UseNpgsql(connectionString)
            .Options;
        return new EchoaDbContext(options);
    }
}
