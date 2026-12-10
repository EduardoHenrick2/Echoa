using Echoa.Domain.Learning;
using Echoa.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Echoa.Api;

public sealed class DevelopmentDemoSeeder(
    EchoaDbContext db,
    UserManager<EchoaUser> users)
{
    private const string DemoEmail = "gabriel.demo@echoa.local";

    public async Task SeedAsync(CancellationToken cancellationToken = default)
    {
        var password = Environment.GetEnvironmentVariable("ECHOA_DEMO_PASSWORD");
        if (string.IsNullOrWhiteSpace(password))
            throw new InvalidOperationException("Set ECHOA_DEMO_PASSWORD before enabling Echoa:SeedDemoData.");

        await db.Database.MigrateAsync(cancellationToken);

        var learner = await users.FindByEmailAsync(DemoEmail);
        if (learner is null)
        {
            learner = new EchoaUser
            {
                UserName = DemoEmail,
                Email = DemoEmail,
                EmailConfirmed = true,
                DisplayName = "Gabriel",
                PreferredUiLanguage = "pt-BR",
                LearningLanguage = "en",
                IsDemo = true
            };

            var result = await users.CreateAsync(learner, password);
            if (!result.Succeeded)
                throw new InvalidOperationException($"Could not seed local demo account: {string.Join(", ", result.Errors.Select(error => error.Code))}.");
        }

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var hasEstimates = await db.SkillEstimates.AnyAsync(estimate => estimate.LearnerId == learner.Id, cancellationToken);
        if (!hasEstimates)
        {
            var examples = new (LearningSkill Skill, decimal Value)[]
            {
                (LearningSkill.Listening, 6.4m), (LearningSkill.Speaking, 5.2m),
                (LearningSkill.Reading, 6.3m), (LearningSkill.Writing, 5.1m),
                (LearningSkill.Grammar, 5.5m), (LearningSkill.Vocabulary, 6.1m)
            };
            db.SkillEstimates.AddRange(examples.Select(example => SkillEstimate.Create(
                learner.Id, "en", example.Skill, example.Value, 0.55m, "demo-v1", DateTimeOffset.UtcNow)));
        }

        var hasProficiency = await db.ProficiencyEstimates.AnyAsync(
            estimate => estimate.LearnerId == learner.Id && estimate.LanguageCode == "en", cancellationToken);
        if (!hasProficiency)
        {
            db.ProficiencyEstimates.Add(ProficiencyEstimate.Create(
                learner.Id, "en", 5.1m, 0.42m, "demo-v1", DateTimeOffset.UtcNow));
        }

        var hasPlan = await db.DailyPlanItems.AnyAsync(item => item.LearnerId == learner.Id && item.PlanDate == today, cancellationToken);
        if (!hasPlan)
        {
            var activities = new (string Title, string Detail, int Minutes, string? ActivityCode)[]
            {
                ("Conversation", "Simple Past", 10, "grammar-simple-past-01"), ("Vocabulary", "Review", 10, null),
                ("Grammar", "Simple Past", 20, "grammar-simple-past-01"), ("Reading", "Comprehension", 15, "reading-park-01"),
                ("Practice", "Reinforcement", 5, null)
            };
            db.DailyPlanItems.AddRange(activities.Select((activity, index) => DailyPlanItem.Create(
                learner.Id, "en", today, index, activity.Title, activity.Detail, activity.Minutes,
                index == 0 ? DailyPlanStatus.Available : DailyPlanStatus.Pending, activity.ActivityCode)));
        }

        await db.SaveChangesAsync(cancellationToken);
    }
}
