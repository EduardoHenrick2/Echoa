using Echoa.Domain.Learning;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.DataProtection.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace Echoa.Infrastructure.Persistence;

public sealed class EchoaDbContext(DbContextOptions<EchoaDbContext> options)
    : IdentityDbContext<EchoaUser, IdentityRole<Guid>, Guid>(options), IDataProtectionKeyContext
{
    public DbSet<DataProtectionKey> DataProtectionKeys { get; set; } = null!;
    public DbSet<SkillEstimate> SkillEstimates => Set<SkillEstimate>();
    public DbSet<ProficiencyEstimate> ProficiencyEstimates => Set<ProficiencyEstimate>();
    public DbSet<DailyPlanItem> DailyPlanItems => Set<DailyPlanItem>();
    public DbSet<VocabularyReviewCard> VocabularyReviewCards => Set<VocabularyReviewCard>();
    public DbSet<VocabularyReviewRecord> VocabularyReviewRecords => Set<VocabularyReviewRecord>();
    public DbSet<LearningActivityAttempt> ActivityAttempts => Set<LearningActivityAttempt>();
    public DbSet<ActivityAnswerRecord> ActivityAnswers => Set<ActivityAnswerRecord>();
    public DbSet<LearningEvidence> LearningEvidence => Set<LearningEvidence>();
    public DbSet<ExperienceLedgerEntry> ExperienceLedger => Set<ExperienceLedgerEntry>();
    public DbSet<AchievementAward> AchievementAwards => Set<AchievementAward>();
    public DbSet<LearnerGoal> LearnerGoals => Set<LearnerGoal>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);
        builder.Entity<DataProtectionKey>().ToTable("data_protection_keys");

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
            entity.Property(estimate => estimate.EvidenceCount).IsRequired();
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
            entity.Property(item => item.ActivityCode).HasMaxLength(80);
            entity.HasAlternateKey(item => new { item.Id, item.LearnerId });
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
            entity.HasIndex(record => new { record.LearnerId, record.ReviewedAt });
            entity.HasOne<EchoaUser>().WithMany().HasForeignKey(record => record.LearnerId).OnDelete(DeleteBehavior.Restrict);
            entity.HasOne<VocabularyReviewCard>().WithMany()
                .HasForeignKey(record => new { record.CardId, record.LearnerId })
                .HasPrincipalKey(card => new { card.Id, card.LearnerId })
                .OnDelete(DeleteBehavior.Restrict);
        });

        builder.Entity<LearningActivityAttempt>(entity =>
        {
            entity.ToTable("activity_attempts", table =>
            {
                table.HasCheckConstraint("ck_activity_attempts_difficulty", "\"Difficulty\" >= 1 AND \"Difficulty\" <= 5");
                table.HasCheckConstraint("ck_activity_attempts_score", "\"Score\" IS NULL OR (\"Score\" >= 0 AND \"Score\" <= 1)");
            });
            entity.HasKey(attempt => attempt.Id);
            entity.HasAlternateKey(attempt => new { attempt.Id, attempt.LearnerId });
            entity.Property(attempt => attempt.LanguageCode).HasMaxLength(16).IsRequired();
            entity.Property(attempt => attempt.ActivityCode).HasMaxLength(80).IsRequired();
            entity.Property(attempt => attempt.ActivityVersion).HasMaxLength(32).IsRequired();
            entity.Property(attempt => attempt.IdempotencyKey).HasMaxLength(100).IsRequired();
            entity.Property(attempt => attempt.Skill).HasConversion<string>().HasMaxLength(24).IsRequired();
            entity.Property(attempt => attempt.Status).HasConversion<string>().HasMaxLength(24).IsRequired();
            entity.Property(attempt => attempt.Score).HasPrecision(4, 3);
            entity.HasIndex(attempt => new { attempt.LearnerId, attempt.IdempotencyKey }).IsUnique();
            entity.HasIndex(attempt => attempt.DailyPlanItemId).IsUnique().HasFilter("\"DailyPlanItemId\" IS NOT NULL");
            entity.HasIndex(attempt => new { attempt.LearnerId, attempt.Status, attempt.StartedAt });
            entity.HasOne<EchoaUser>().WithMany().HasForeignKey(attempt => attempt.LearnerId).OnDelete(DeleteBehavior.Restrict);
            entity.HasOne<DailyPlanItem>().WithMany()
                .HasForeignKey(attempt => new { attempt.DailyPlanItemId, attempt.LearnerId })
                .HasPrincipalKey(item => new { item.Id, item.LearnerId }).OnDelete(DeleteBehavior.Restrict);
        });

        builder.Entity<ActivityAnswerRecord>(entity =>
        {
            entity.ToTable("activity_answers");
            entity.HasKey(answer => answer.Id);
            entity.HasIndex(answer => new { answer.AttemptId, answer.LearnerId }).IsUnique();
            entity.HasOne<LearningActivityAttempt>().WithMany()
                .HasForeignKey(answer => new { answer.AttemptId, answer.LearnerId })
                .HasPrincipalKey(attempt => new { attempt.Id, attempt.LearnerId }).OnDelete(DeleteBehavior.Restrict);
        });

        builder.Entity<LearningEvidence>(entity =>
        {
            entity.ToTable("learning_evidence", table =>
            {
                table.HasCheckConstraint("ck_learning_evidence_difficulty", "\"Difficulty\" >= 1 AND \"Difficulty\" <= 5");
                table.HasCheckConstraint("ck_learning_evidence_score", "\"Score\" >= 0 AND \"Score\" <= 1");
            });
            entity.HasKey(evidence => evidence.Id);
            entity.Property(evidence => evidence.LanguageCode).HasMaxLength(16).IsRequired();
            entity.Property(evidence => evidence.Skill).HasConversion<string>().HasMaxLength(24).IsRequired();
            entity.Property(evidence => evidence.ScoringVersion).HasMaxLength(32).IsRequired();
            entity.Property(evidence => evidence.Score).HasPrecision(4, 3);
            entity.HasIndex(evidence => evidence.AttemptId).IsUnique();
            entity.HasIndex(evidence => new { evidence.LearnerId, evidence.LanguageCode, evidence.Skill, evidence.ObservedAt });
            entity.HasIndex(evidence => new { evidence.LearnerId, evidence.LanguageCode, evidence.ObservedAt });
            entity.HasOne<EchoaUser>().WithMany().HasForeignKey(evidence => evidence.LearnerId).OnDelete(DeleteBehavior.Restrict);
            entity.HasOne<LearningActivityAttempt>().WithMany()
                .HasForeignKey(evidence => new { evidence.AttemptId, evidence.LearnerId })
                .HasPrincipalKey(attempt => new { attempt.Id, attempt.LearnerId }).OnDelete(DeleteBehavior.Restrict);
        });

        builder.Entity<ExperienceLedgerEntry>(entity =>
        {
            entity.ToTable("experience_ledger", table =>
                table.HasCheckConstraint("ck_experience_ledger_points", "\"Points\" > 0"));
            entity.HasKey(entry => entry.Id);
            entity.Property(entry => entry.Rule).HasMaxLength(32).IsRequired();
            entity.HasIndex(entry => new { entry.LearnerId, entry.AttemptId, entry.Rule }).IsUnique();
            entity.HasIndex(entry => new { entry.LearnerId, entry.EarnedAt });
            entity.HasOne<EchoaUser>().WithMany().HasForeignKey(entry => entry.LearnerId).OnDelete(DeleteBehavior.Restrict);
            entity.HasOne<LearningActivityAttempt>().WithMany()
                .HasForeignKey(entry => new { entry.AttemptId, entry.LearnerId })
                .HasPrincipalKey(attempt => new { attempt.Id, attempt.LearnerId }).OnDelete(DeleteBehavior.Restrict);
        });

        builder.Entity<AchievementAward>(entity =>
        {
            entity.ToTable("achievement_awards");
            entity.HasKey(award => award.Id);
            entity.Property(award => award.AchievementCode).HasMaxLength(48).IsRequired();
            entity.HasIndex(award => new { award.LearnerId, award.AchievementCode }).IsUnique();
            entity.HasIndex(award => new { award.LearnerId, award.EarnedAt });
            entity.HasOne<EchoaUser>().WithMany().HasForeignKey(award => award.LearnerId).OnDelete(DeleteBehavior.Restrict);
        });

        builder.Entity<LearnerGoal>(entity =>
        {
            entity.ToTable("learner_goals", table =>
            {
                table.HasCheckConstraint("ck_learner_goals_daily_minutes", "\"DailyMinutesTarget\" >= 5 AND \"DailyMinutesTarget\" <= 240 AND \"DailyMinutesTarget\" % 5 = 0");
                table.HasCheckConstraint("ck_learner_goals_weekly_active_days", "\"WeeklyActiveDaysTarget\" >= 1 AND \"WeeklyActiveDaysTarget\" <= 7");
            });
            entity.HasKey(goal => goal.Id);
            entity.HasIndex(goal => goal.LearnerId).IsUnique();
            entity.HasOne<EchoaUser>().WithMany().HasForeignKey(goal => goal.LearnerId).OnDelete(DeleteBehavior.Restrict);
        });
    }
}
