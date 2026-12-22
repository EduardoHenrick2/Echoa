using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Echoa.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddTemporalQueryIndexes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateIndex(
                name: "IX_vocabulary_review_records_LearnerId_ReviewedAt",
                table: "vocabulary_review_records",
                columns: new[] { "LearnerId", "ReviewedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_learning_evidence_LearnerId_LanguageCode_ObservedAt",
                table: "learning_evidence",
                columns: new[] { "LearnerId", "LanguageCode", "ObservedAt" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_vocabulary_review_records_LearnerId_ReviewedAt",
                table: "vocabulary_review_records");

            migrationBuilder.DropIndex(
                name: "IX_learning_evidence_LearnerId_LanguageCode_ObservedAt",
                table: "learning_evidence");
        }
    }
}
