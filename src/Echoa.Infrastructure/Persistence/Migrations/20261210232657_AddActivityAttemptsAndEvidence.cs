using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Echoa.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddActivityAttemptsAndEvidence : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ActivityCode",
                table: "daily_plan_items",
                type: "character varying(80)",
                maxLength: 80,
                nullable: true);

            migrationBuilder.AddUniqueConstraint(
                name: "AK_daily_plan_items_Id_LearnerId",
                table: "daily_plan_items",
                columns: new[] { "Id", "LearnerId" });

            migrationBuilder.CreateTable(
                name: "activity_attempts",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    LearnerId = table.Column<Guid>(type: "uuid", nullable: false),
                    LanguageCode = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    ActivityCode = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    ActivityVersion = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    Skill = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    Difficulty = table.Column<int>(type: "integer", nullable: false),
                    DailyPlanItemId = table.Column<Guid>(type: "uuid", nullable: true),
                    IdempotencyKey = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Status = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    Score = table.Column<decimal>(type: "numeric(4,3)", precision: 4, scale: 3, nullable: true),
                    StartedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    CompletedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_activity_attempts", x => x.Id);
                    table.UniqueConstraint("AK_activity_attempts_Id_LearnerId", x => new { x.Id, x.LearnerId });
                    table.CheckConstraint("ck_activity_attempts_difficulty", "\"Difficulty\" >= 1 AND \"Difficulty\" <= 5");
                    table.CheckConstraint("ck_activity_attempts_score", "\"Score\" IS NULL OR (\"Score\" >= 0 AND \"Score\" <= 1)");
                    table.ForeignKey(
                        name: "FK_activity_attempts_AspNetUsers_LearnerId",
                        column: x => x.LearnerId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_activity_attempts_daily_plan_items_DailyPlanItemId_LearnerId",
                        columns: x => new { x.DailyPlanItemId, x.LearnerId },
                        principalTable: "daily_plan_items",
                        principalColumns: new[] { "Id", "LearnerId" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "activity_answers",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    AttemptId = table.Column<Guid>(type: "uuid", nullable: false),
                    LearnerId = table.Column<Guid>(type: "uuid", nullable: false),
                    IsCorrect = table.Column<bool>(type: "boolean", nullable: false),
                    AnsweredAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_activity_answers", x => x.Id);
                    table.ForeignKey(
                        name: "FK_activity_answers_activity_attempts_AttemptId_LearnerId",
                        columns: x => new { x.AttemptId, x.LearnerId },
                        principalTable: "activity_attempts",
                        principalColumns: new[] { "Id", "LearnerId" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "learning_evidence",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    LearnerId = table.Column<Guid>(type: "uuid", nullable: false),
                    AttemptId = table.Column<Guid>(type: "uuid", nullable: false),
                    LanguageCode = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    Skill = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    Difficulty = table.Column<int>(type: "integer", nullable: false),
                    Score = table.Column<decimal>(type: "numeric(4,3)", precision: 4, scale: 3, nullable: false),
                    ScoringVersion = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    ObservedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_learning_evidence", x => x.Id);
                    table.CheckConstraint("ck_learning_evidence_difficulty", "\"Difficulty\" >= 1 AND \"Difficulty\" <= 5");
                    table.CheckConstraint("ck_learning_evidence_score", "\"Score\" >= 0 AND \"Score\" <= 1");
                    table.ForeignKey(
                        name: "FK_learning_evidence_AspNetUsers_LearnerId",
                        column: x => x.LearnerId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_learning_evidence_activity_attempts_AttemptId_LearnerId",
                        columns: x => new { x.AttemptId, x.LearnerId },
                        principalTable: "activity_attempts",
                        principalColumns: new[] { "Id", "LearnerId" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_activity_answers_AttemptId_LearnerId",
                table: "activity_answers",
                columns: new[] { "AttemptId", "LearnerId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_activity_attempts_DailyPlanItemId",
                table: "activity_attempts",
                column: "DailyPlanItemId",
                unique: true,
                filter: "\"DailyPlanItemId\" IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_activity_attempts_DailyPlanItemId_LearnerId",
                table: "activity_attempts",
                columns: new[] { "DailyPlanItemId", "LearnerId" });

            migrationBuilder.CreateIndex(
                name: "IX_activity_attempts_LearnerId_IdempotencyKey",
                table: "activity_attempts",
                columns: new[] { "LearnerId", "IdempotencyKey" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_activity_attempts_LearnerId_Status_StartedAt",
                table: "activity_attempts",
                columns: new[] { "LearnerId", "Status", "StartedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_learning_evidence_AttemptId",
                table: "learning_evidence",
                column: "AttemptId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_learning_evidence_AttemptId_LearnerId",
                table: "learning_evidence",
                columns: new[] { "AttemptId", "LearnerId" });

            migrationBuilder.CreateIndex(
                name: "IX_learning_evidence_LearnerId_LanguageCode_Skill_ObservedAt",
                table: "learning_evidence",
                columns: new[] { "LearnerId", "LanguageCode", "Skill", "ObservedAt" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "activity_answers");

            migrationBuilder.DropTable(
                name: "learning_evidence");

            migrationBuilder.DropTable(
                name: "activity_attempts");

            migrationBuilder.DropUniqueConstraint(
                name: "AK_daily_plan_items_Id_LearnerId",
                table: "daily_plan_items");

            migrationBuilder.DropColumn(
                name: "ActivityCode",
                table: "daily_plan_items");
        }
    }
}
