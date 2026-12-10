using Echoa.Domain.Learning;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace Echoa.Infrastructure.Persistence;

public sealed class EchoaDbContext(DbContextOptions<EchoaDbContext> options)
    : IdentityDbContext<EchoaUser, IdentityRole<Guid>, Guid>(options)
{
    public DbSet<SkillEstimate> SkillEstimates => Set<SkillEstimate>();
    public DbSet<ProficiencyEstimate> ProficiencyEstimates => Set<ProficiencyEstimate>();
    public DbSet<DailyPlanItem> DailyPlanItems => Set<DailyPlanItem>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        builder.Entity<EchoaUser>(entity =>
        {
            entity.Property(user => user.DisplayName).HasMaxLength(100).IsRequired();
            entity.Property(user => user.PreferredUiLanguage).HasMaxLength(16).IsRequired();
            entity.Property(user => user.LearningLanguage).HasMaxLength(16).IsRequired();
        });

        builder.Entity<SkillEstimate>(entity =>
        {
            entity.ToTable("skill_estimates", table =>
            {
                table.HasCheckConstraint("ck_skill_estimates_value", "\"Value\" >= 0 AND \"Value\" <= 10");
                table.HasCheckConstraint("ck_skill_estimates_confidence", "\"Confidence\" >= 0 AND \"Confidence\" <= 1");
            });
            entity.HasKey(estimate => estimate.Id);
            entity.Property(estimate => estimate.LanguageCode).HasMaxLength(16).IsRequired();
            entity.Property(estimate => estimate.Value).HasPrecision(4, 2);
            entity.Property(estimate => estimate.Confidence).HasPrecision(4, 3);
            entity.Property(estimate => estimate.AlgorithmVersion).HasMaxLength(32).IsRequired();
            entity.Property(estimate => estimate.UpdatedAt).IsRequired();
            entity.HasIndex(estimate => new { estimate.LearnerId, estimate.LanguageCode, estimate.Skill, estimate.AlgorithmVersion }).IsUnique();
            entity.HasOne<EchoaUser>().WithMany().HasForeignKey(estimate => estimate.LearnerId).OnDelete(DeleteBehavior.Restrict);
        });

        builder.Entity<DailyPlanItem>(entity =>
        {
            entity.ToTable("daily_plan_items", table =>
                table.HasCheckConstraint("ck_daily_plan_items_duration", "\"DurationMinutes\" > 0 AND \"DurationMinutes\" <= 240"));
            entity.HasKey(item => item.Id);
            entity.Property(item => item.LanguageCode).HasMaxLength(16).IsRequired();
            entity.Property(item => item.Title).HasMaxLength(100).IsRequired();
            entity.Property(item => item.Detail).HasMaxLength(160).IsRequired();
            entity.Property(item => item.Status).HasConversion<string>().HasMaxLength(24).IsRequired();
            entity.HasIndex(item => new { item.LearnerId, item.PlanDate, item.Position }).IsUnique();
            entity.HasIndex(item => new { item.LearnerId, item.PlanDate, item.Status });
            entity.HasOne<EchoaUser>().WithMany().HasForeignKey(item => item.LearnerId).OnDelete(DeleteBehavior.Restrict);
        });

        builder.Entity<ProficiencyEstimate>(entity =>
        {
            entity.ToTable("proficiency_estimates", table =>
            {
                table.HasCheckConstraint("ck_proficiency_estimates_value", "\"Value\" >= 0 AND \"Value\" <= 10");
                table.HasCheckConstraint("ck_proficiency_estimates_confidence", "\"Confidence\" >= 0 AND \"Confidence\" <= 1");
            });
            entity.HasKey(estimate => estimate.Id);
            entity.Property(estimate => estimate.LanguageCode).HasMaxLength(16).IsRequired();
            entity.Property(estimate => estimate.Value).HasPrecision(4, 2);
            entity.Property(estimate => estimate.Confidence).HasPrecision(4, 3);
            entity.Property(estimate => estimate.AlgorithmVersion).HasMaxLength(32).IsRequired();
            entity.Property(estimate => estimate.UpdatedAt).IsRequired();
            entity.HasIndex(estimate => new { estimate.LearnerId, estimate.LanguageCode, estimate.AlgorithmVersion }).IsUnique();
            entity.HasOne<EchoaUser>().WithMany().HasForeignKey(estimate => estimate.LearnerId).OnDelete(DeleteBehavior.Restrict);
        });
    }
}
