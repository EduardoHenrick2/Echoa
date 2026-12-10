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
    public DbSet<VocabularyReviewCard> VocabularyReviewCards => Set<VocabularyReviewCard>();
    public DbSet<VocabularyReviewRecord> VocabularyReviewRecords => Set<VocabularyReviewRecord>();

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

        builder.Entity<VocabularyReviewCard>(entity =>
        {
            entity.ToTable("vocabulary_review_cards", table =>
            {
                table.HasCheckConstraint("ck_vocabulary_review_cards_ease", "\"EaseFactor\" >= 1.3");
                table.HasCheckConstraint("ck_vocabulary_review_cards_interval", "\"IntervalDays\" >= 0 AND \"IntervalDays\" <= 3650");
                table.HasCheckConstraint("ck_vocabulary_review_cards_repetitions", "\"RepetitionCount\" >= 0");
                table.HasCheckConstraint("ck_vocabulary_review_cards_revision", "\"Revision\" >= 0");
            });
            entity.HasKey(card => card.Id);
            entity.HasAlternateKey(card => new { card.Id, card.LearnerId });
            entity.Property(card => card.LanguageCode).HasMaxLength(16).IsRequired();
            entity.Property(card => card.Term).HasMaxLength(120).IsRequired();
            entity.Property(card => card.NormalizedTerm).HasMaxLength(120).IsRequired();
            entity.Property(card => card.Meaning).HasMaxLength(240).IsRequired();
            entity.Property(card => card.EaseFactor).HasPrecision(4, 2);
            entity.Property(card => card.Revision).IsConcurrencyToken();
            entity.HasIndex(card => new { card.LearnerId, card.LanguageCode, card.NormalizedTerm }).IsUnique();
            entity.HasIndex(card => new { card.LearnerId, card.DueDate });
            entity.HasOne<EchoaUser>().WithMany().HasForeignKey(card => card.LearnerId).OnDelete(DeleteBehavior.Restrict);
        });

        builder.Entity<VocabularyReviewRecord>(entity =>
        {
            entity.ToTable("vocabulary_review_records", table =>
            {
                table.HasCheckConstraint("ck_vocabulary_review_records_grade", "\"Grade\" >= 0 AND \"Grade\" <= 5");
                table.HasCheckConstraint("ck_vocabulary_review_records_interval", "\"IntervalDays\" > 0");
            });
            entity.HasKey(record => record.Id);
            entity.Property(record => record.IdempotencyKey).HasMaxLength(100).IsRequired();
            entity.HasIndex(record => new { record.LearnerId, record.IdempotencyKey }).IsUnique();
            entity.HasOne<EchoaUser>().WithMany().HasForeignKey(record => record.LearnerId).OnDelete(DeleteBehavior.Restrict);
            entity.HasOne<VocabularyReviewCard>().WithMany()
                .HasForeignKey(record => new { record.CardId, record.LearnerId })
                .HasPrincipalKey(card => new { card.Id, card.LearnerId })
                .OnDelete(DeleteBehavior.Restrict);
        });
    }
}
