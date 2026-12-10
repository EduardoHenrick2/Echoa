using Echoa.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddOpenApi();
builder.Services.AddDbContext<EchoaDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("Echoa")));

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseHttpsRedirection();
app.UseAuthorization();
app.MapControllers();
app.MapGet("/api/v1/health/live", () => Results.Ok(new { status = "ok" }))
    .WithName("GetLiveness")
    .WithTags("Health");
app.MapGet("/api/v1/health/ready", async (EchoaDbContext db, CancellationToken cancellationToken) =>
{
    try
    {
        return await db.Database.CanConnectAsync(cancellationToken)
            ? Results.Ok(new { status = "ready" })
            : Results.StatusCode(StatusCodes.Status503ServiceUnavailable);
    }
    catch
    {
        return Results.StatusCode(StatusCodes.Status503ServiceUnavailable);
    }
}).WithName("GetReadiness").WithTags("Health");

app.Run();

public partial class Program;
