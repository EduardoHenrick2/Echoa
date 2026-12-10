using Echoa.Application.Activities;
using Echoa.Application.Music;
using Echoa.Domain.Learning;

namespace Echoa.Application.Tests.Music;

public sealed class OriginalMusicCatalogTests
{
    [Fact]
    public void DemoTrack_DeclaresOriginalRightsAndNoAiProcessing()
    {
        var track = Assert.Single(new OriginalMusicCatalog().GetTracks("en"));

        Assert.Equal("Echoa Original Demo", track.Artist);
        Assert.Contains("original", track.Rights.LyricsRights, StringComparison.OrdinalIgnoreCase);
        Assert.False(track.Rights.AiProcessingAllowed);
        Assert.Equal("music-morning-steps-01", track.ActivityCode);
    }

    [Fact]
    public void DemoTrack_UsesOriginalLyricsAndHasMatchingListeningAssessment()
    {
        var track = Assert.Single(new OriginalMusicCatalog().GetTracks("en"));
        var catalog = new LearningActivityCatalog();
        var activity = catalog.Find("en", track.ActivityCode);

        Assert.NotNull(activity);
        Assert.Equal(LearningSkill.Listening, activity.Skill);
        Assert.Contains("light", track.Lyrics[0].Text, StringComparison.OrdinalIgnoreCase);
        Assert.True(catalog.Evaluate(activity, "light").IsCorrect);
        Assert.DoesNotContain(catalog.GetPublished("en"), item => item.Code == track.ActivityCode);
    }

    [Fact]
    public void Catalog_IsLanguageScopedAndDoesNotPublishUnknownTracks()
    {
        var catalog = new OriginalMusicCatalog();

        Assert.Empty(catalog.GetTracks("fr"));
        Assert.Null(catalog.Find("en", "licensed-hit-01"));
    }
}
