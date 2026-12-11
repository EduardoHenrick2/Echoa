using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Echoa.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddExperienceLedger : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "experience_ledger",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    LearnerId = table.Column<Guid>(type: "uuid", nullable: false),
                    AttemptId = table.Column<Guid>(type: "uuid", nullable: false),
                    Points = table.Column<int>(type: "integer", nullable: false),
                    Rule = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    EarnedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_experience_ledger", x => x.Id);
                    table.CheckConstraint("ck_experience_ledger_points", "\"Points\" > 0");
                    table.ForeignKey(
                        name: "FK_experience_ledger_AspNetUsers_LearnerId",
                        column: x => x.LearnerId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_experience_ledger_activity_attempts_AttemptId_LearnerId",
                        columns: x => new { x.AttemptId, x.LearnerId },
                        principalTable: "activity_attempts",
                        principalColumns: new[] { "Id", "LearnerId" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_experience_ledger_AttemptId_LearnerId",
                table: "experience_ledger",
                columns: new[] { "AttemptId", "LearnerId" });

            migrationBuilder.CreateIndex(
                name: "IX_experience_ledger_LearnerId_AttemptId_Rule",
                table: "experience_ledger",
                columns: new[] { "LearnerId", "AttemptId", "Rule" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_experience_ledger_LearnerId_EarnedAt",
                table: "experience_ledger",
                columns: new[] { "LearnerId", "EarnedAt" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "experience_ledger");
        }
    }
}
