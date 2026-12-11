using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Echoa.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddLearnerGoals : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "learner_goals",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    LearnerId = table.Column<Guid>(type: "uuid", nullable: false),
                    DailyMinutesTarget = table.Column<int>(type: "integer", nullable: false),
                    WeeklyActiveDaysTarget = table.Column<int>(type: "integer", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_learner_goals", x => x.Id);
                    table.CheckConstraint("ck_learner_goals_daily_minutes", "\"DailyMinutesTarget\" >= 5 AND \"DailyMinutesTarget\" <= 240 AND \"DailyMinutesTarget\" % 5 = 0");
                    table.CheckConstraint("ck_learner_goals_weekly_active_days", "\"WeeklyActiveDaysTarget\" >= 1 AND \"WeeklyActiveDaysTarget\" <= 7");
                    table.ForeignKey(
                        name: "FK_learner_goals_AspNetUsers_LearnerId",
                        column: x => x.LearnerId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_learner_goals_LearnerId",
                table: "learner_goals",
                column: "LearnerId",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "learner_goals");
        }
    }
}
