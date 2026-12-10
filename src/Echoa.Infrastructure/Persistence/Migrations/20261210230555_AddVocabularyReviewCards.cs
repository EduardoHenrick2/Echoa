using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Echoa.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddVocabularyReviewCards : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "vocabulary_review_cards",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    LearnerId = table.Column<Guid>(type: "uuid", nullable: false),
                    LanguageCode = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    Term = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    NormalizedTerm = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    Meaning = table.Column<string>(type: "character varying(240)", maxLength: 240, nullable: false),
                    IntervalDays = table.Column<int>(type: "integer", nullable: false),
                    EaseFactor = table.Column<decimal>(type: "numeric(4,2)", precision: 4, scale: 2, nullable: false),
                    RepetitionCount = table.Column<int>(type: "integer", nullable: false),
                    Revision = table.Column<int>(type: "integer", nullable: false),
                    DueDate = table.Column<DateOnly>(type: "date", nullable: false),
                    LastReviewedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vocabulary_review_cards", x => x.Id);
                    table.UniqueConstraint("AK_vocabulary_review_cards_Id_LearnerId", x => new { x.Id, x.LearnerId });
                    table.CheckConstraint("ck_vocabulary_review_cards_ease", "\"EaseFactor\" >= 1.3");
                    table.CheckConstraint("ck_vocabulary_review_cards_interval", "\"IntervalDays\" >= 0 AND \"IntervalDays\" <= 3650");
                    table.CheckConstraint("ck_vocabulary_review_cards_repetitions", "\"RepetitionCount\" >= 0");
                    table.CheckConstraint("ck_vocabulary_review_cards_revision", "\"Revision\" >= 0");
                    table.ForeignKey(
                        name: "FK_vocabulary_review_cards_AspNetUsers_LearnerId",
                        column: x => x.LearnerId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "vocabulary_review_records",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    LearnerId = table.Column<Guid>(type: "uuid", nullable: false),
                    CardId = table.Column<Guid>(type: "uuid", nullable: false),
                    IdempotencyKey = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Grade = table.Column<int>(type: "integer", nullable: false),
                    IntervalDays = table.Column<int>(type: "integer", nullable: false),
                    DueDate = table.Column<DateOnly>(type: "date", nullable: false),
                    ReviewedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vocabulary_review_records", x => x.Id);
                    table.CheckConstraint("ck_vocabulary_review_records_grade", "\"Grade\" >= 0 AND \"Grade\" <= 5");
                    table.CheckConstraint("ck_vocabulary_review_records_interval", "\"IntervalDays\" > 0");
                    table.ForeignKey(
                        name: "FK_vocabulary_review_records_AspNetUsers_LearnerId",
                        column: x => x.LearnerId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_vocabulary_review_records_vocabulary_review_cards_CardId_Le~",
                        columns: x => new { x.CardId, x.LearnerId },
                        principalTable: "vocabulary_review_cards",
                        principalColumns: new[] { "Id", "LearnerId" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_vocabulary_review_cards_LearnerId_DueDate",
                table: "vocabulary_review_cards",
                columns: new[] { "LearnerId", "DueDate" });

            migrationBuilder.CreateIndex(
                name: "IX_vocabulary_review_cards_LearnerId_LanguageCode_NormalizedTe~",
                table: "vocabulary_review_cards",
                columns: new[] { "LearnerId", "LanguageCode", "NormalizedTerm" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_vocabulary_review_records_CardId_LearnerId",
                table: "vocabulary_review_records",
                columns: new[] { "CardId", "LearnerId" });

            migrationBuilder.CreateIndex(
                name: "IX_vocabulary_review_records_LearnerId_IdempotencyKey",
                table: "vocabulary_review_records",
                columns: new[] { "LearnerId", "IdempotencyKey" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "vocabulary_review_records");

            migrationBuilder.DropTable(
                name: "vocabulary_review_cards");
        }
    }
}
