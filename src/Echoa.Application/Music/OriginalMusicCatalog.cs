using Echoa.Domain.Learning;

namespace Echoa.Application.Music;

public sealed record MusicLyricLine(int Position, string Text);
public sealed record MusicVocabularyItem(string Term, string Meaning, string Example);
public sealed record MusicRightsMetadata(
    string AudioRights, string LyricsRights, string TranslationRights, bool AiProcessingAllowed, string SourceKind);
public sealed record OriginalMusicTrack(
    string Code, string LanguageCode, string Title, string Artist, string Description, int TempoBpm,
    string ActivityCode, string GapWord, IReadOnlyList<string> Choices,
    IReadOnlyList<MusicLyricLine> Lyrics, IReadOnlyList<MusicVocabularyItem> Vocabulary,
    MusicRightsMetadata Rights);

/// <summary>Rights-explicit, original demonstration tracks. Audio is generated in the browser.</summary>
public sealed class OriginalMusicCatalog
{
    private static readonly OriginalMusicTrack[] Tracks =
    [
        new(
            "morning-steps-01", "en", "Morning Steps", "Echoa Original Demo",
            "A short original verse about starting a new day. The browser creates a soft instrumental backing and reads the lyrics with its English voice.",
            88, "music-morning-steps-01", "light", ["light", "night", "flight", "street"],
            [
                new(1, "Morning light is on the window"),
                new(2, "I lace my shoes and greet the day"),
                new(3, "Little steps can take me further"),
                new(4, "I will find my own way")
            ],
            [
                new("lace", "amarrar (cadarços)", "I lace my shoes before I go outside."),
                new("further", "mais longe; adiante", "With practice, you can travel further."),
                new("own way", "o próprio caminho", "She likes to learn in her own way.")
            ],
            new("Echoa backing is synthesized in browser; spoken reading uses the browser/device voice and its terms", "Echoa-authored original; no third-party lyrics", "No translation supplied", false, "browser-generated backing plus browser/device speech synthesis"))
    ];

    public IReadOnlyList<OriginalMusicTrack> GetTracks(string languageCode) => Tracks
        .Where(track => track.LanguageCode.Equals(languageCode, StringComparison.OrdinalIgnoreCase))
        .ToArray();

    public OriginalMusicTrack? Find(string languageCode, string code) => Tracks.SingleOrDefault(track =>
        track.LanguageCode.Equals(languageCode, StringComparison.OrdinalIgnoreCase)
        && track.Code.Equals(code, StringComparison.OrdinalIgnoreCase));
}
