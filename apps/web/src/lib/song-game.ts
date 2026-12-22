/** Rules of the YouTube typing game. No browser or React here, so every rule is unit tested. */
export type SongMode = "choose" | "fill" | "full";
export type LyricLine = { start: number; end: number; text: string };
export type LyricsVersion = { id: number; artist: string; title: string; duration: number; lines: LyricLine[] };
export type WordStatus = "given" | "pending" | "right" | "skipped";
export type SongWord = { text: string; answer: string; status: WordStatus; failed: boolean; options: string[] };
export type GameLine = LyricLine & { words: SongWord[] };
export type PlayerCommand = "none" | "pause" | "play" | "rewind" | "finish";

const MAX_LINE_SECONDS = 15;
/** Beyond this overshoot the learner moved the video forward, so the pending line is played again. */
const REWIND_AFTER_SECONDS = 1.5;

export function parseVideoId(input: string): string | null {
  const value = input.trim();
  const valid = (id: string | null | undefined) => id && /^[\w-]{11}$/.test(id) ? id : null;
  if (valid(value)) return value;
  let url: URL;
  try { url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`); } catch { return null; }
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
  if (host === "youtu.be") return valid(url.pathname.split("/")[1]);
  if (host !== "youtube.com" && host !== "youtube-nocookie.com") return null;
  if (url.pathname === "/watch") return valid(url.searchParams.get("v"));
  const [, kind, id] = url.pathname.split("/");
  return ["embed", "shorts", "live", "v"].includes(kind) ? valid(id) : null;
}

/** "Artist - Song (Official Video)" → artist and song. The learner can correct the guess. */
export function guessSong(videoTitle: string, channel: string): { artist: string; title: string } {
  const cleaned = videoTitle
    .replace(/[([][^)\]]*\b(official|video|audio|lyrics?|visuali[sz]er|remaster(ed)?|hd|hq|4k|mv|clipe|legendado|letra)\b[^)\]]*[)\]]/gi, " ")
    .replace(/\s+/g, " ").trim();
  const channelName = channel.replace(/\s*-\s*topic$/i, "").replace(/vevo$/i, "").trim();
  const parts = cleaned.split(/\s+[-–—|]\s+/);
  return parts.length > 1
    ? { artist: parts[0].trim(), title: parts[1].trim() }
    : { artist: channelName, title: cleaned };
}

export function parseSyncedLyrics(source: string, duration: number): LyricLine[] {
  const offset = Number(/^\[offset:\s*([+-]?\d+)\s*\]/im.exec(source)?.[1] ?? 0) / 1000;
  const entries: { start: number; text: string }[] = [];
  for (const row of source.split(/\r?\n/)) {
    const stamps = [...row.matchAll(/\[(\d{1,3}):(\d{1,2}(?:[.:]\d{1,3})?)\]/g)];
    if (!stamps.length) continue;
    const text = row.replace(/\[[^\]]*\]/g, "").replace(/<\d+:\d+(?:\.\d+)?>/g, "").replace(/\s+/g, " ").trim();
    for (const [, minutes, seconds] of stamps)
      entries.push({ start: Math.max(0, Number(minutes) * 60 + Number(seconds.replace(":", ".")) - offset), text });
  }
  entries.sort((a, b) => a.start - b.start);
  const videoEnd = duration > 0 ? duration - 0.4 : Infinity;
  return entries.flatMap(({ start, text }, index) => {
    // An empty timestamp marks where the previous line stops being sung.
    const next = entries.find((entry, position) => position > index && entry.start > start)?.start ?? Infinity;
    const end = Math.min(next, start + MAX_LINE_SECONDS, videoEnd);
    return normalizeWord(text) && end > start ? [{ start, end, text }] : [];
  });
}

/** Case, accents and punctuation never count as typing mistakes. */
export function normalizeWord(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

/** Closest duration first: another recording of the song has its lines at other times. */
export function rankVersions(results: unknown, videoDuration: number): LyricsVersion[] {
  if (!Array.isArray(results)) return [];
  const seen = new Set<string>();
  return results.flatMap((item: Record<string, unknown>) => {
    if (typeof item?.syncedLyrics !== "string") return [];
    const duration = Number(item.duration) || 0;
    const lines = parseSyncedLyrics(item.syncedLyrics, videoDuration || duration);
    return lines.length ? [{
      id: Number(item.id), artist: String(item.artistName ?? ""), title: String(item.trackName ?? ""), duration, lines,
    }] : [];
  }).sort((a, b) => Math.abs(a.duration - videoDuration) - Math.abs(b.duration - videoDuration))
    // The service lists the same lyrics once per album.
    .filter(({ lines }) => {
      const signature = lines.map(line => `${Math.round(line.start)}${normalizeWord(line.text)}`).join("|");
      return !seen.has(signature) && seen.add(signature);
    }).slice(0, 8);
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [copy[index], copy[other]] = [copy[other], copy[index]];
  }
  return copy;
}

export function buildLines(lines: LyricLine[], mode: SongMode, random: () => number = Math.random): GameLine[] {
  const bank = [...new Map(lines.flatMap(line => line.text.split(" "))
    .map(word => [normalizeWord(word), word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")] as const)
    .filter(([key]) => key)).entries()];
  return lines.map(line => {
    const words: SongWord[] = line.text.split(" ").map(text =>
      ({ text, answer: normalizeWord(text), status: "given", failed: false, options: [] }));
    const askable = words.filter(word => word.answer);
    // Very short words teach little, so they are blanks only when the line has nothing longer.
    const longer = askable.filter(word => word.answer.length > 2);
    const chosen = mode === "full" ? askable
      : shuffle(longer.length ? longer : askable, random).slice(0, Math.max(1, Math.round(askable.length / 4)));
    for (const word of chosen) {
      word.status = "pending";
      if (mode !== "choose") continue;
      const own = bank.find(([key]) => key === word.answer)!;
      const others = shuffle(bank.filter(([key]) => key !== word.answer), random).slice(0, 3);
      word.options = shuffle([own, ...others], random).map(([, label]) => label);
    }
    return { ...line, words };
  });
}

export type SongResult = {
  correctWords: number; totalWords: number; accuracy: number; wordsPerMinute: number | null;
  hardLines: string[]; missedWords: string[];
};

export class SongGame {
  readonly lines: GameLine[];
  readonly mode: SongMode;
  index = 0;
  /** The video is stopped at the end of the line until its words are right. */
  waiting = false;
  finished = false;
  draft = "";
  wrong = false;
  private released = false;
  private lineTypingSince: number | null = null;
  private typedMilliseconds = 0;
  private typedCharacters = 0;

  constructor(lines: LyricLine[], mode: SongMode, random: () => number = Math.random) {
    this.mode = mode;
    this.lines = buildLines(lines, mode, random);
    this.finished = this.lines.length === 0;
  }

  get line(): GameLine | null { return this.finished ? null : this.lines[this.index]; }
  get word(): SongWord | null { return this.line?.words.find(word => word.status === "pending") ?? null; }

  /** Called several times per second with the song position (video time minus the learner's adjustment). */
  tick(time: number): PlayerCommand {
    const line = this.line;
    if (!line) return "none";
    if (this.waiting) {
      // The learner pressed play on the video itself: let it run and give up this line when the next starts.
      if (!this.released || time < (this.lines[this.index + 1]?.start ?? line.end + 1)) return "none";
      this.settlePending();
      return this.advance() === "finish" ? "finish" : "none";
    }
    if (time < line.end) return "none";
    if (!this.word) return this.advance() === "finish" ? "finish" : "none";
    if (time > line.end + REWIND_AFTER_SECONDS) return "rewind";
    this.waiting = true;
    return "pause";
  }

  type(value: string, now: number): PlayerCommand {
    const word = this.word;
    if (!word) return "none";
    this.draft = value.trimStart();
    const typed = normalizeWord(value);
    if (typed) this.lineTypingSince ??= now;
    if (typed !== word.answer) {
      this.wrong = !word.answer.startsWith(typed);
      if (this.wrong) word.failed = true;
      return "none";
    }
    this.typedCharacters += word.answer.length;
    return this.accept(word, now);
  }

  choose(option: string): PlayerCommand {
    const word = this.word;
    if (!word) return "none";
    if (normalizeWord(option) === word.answer) return this.accept(word, 0);
    word.failed = true;
    word.options = word.options.filter(item => item !== option);
    this.wrong = true;
    return "none";
  }

  /** Plays the current line again without any penalty. */
  repeat(): PlayerCommand {
    if (!this.line) return "none";
    this.waiting = false;
    this.released = false;
    return "rewind";
  }

  skip(): PlayerCommand {
    if (!this.word) return "none";
    this.settlePending();
    return this.lineDone();
  }

  /** The learner used the video's own play button while the game was waiting. */
  playedByLearner(): void { if (this.waiting) this.released = true; }

  result(): SongResult {
    const asked = this.lines.flatMap(line => line.words).filter(word => word.status === "right" || word.status === "skipped");
    const missed = (word: SongWord) => word.status === "skipped" || (word.status === "right" && word.failed);
    const correctWords = asked.filter(word => !missed(word)).length;
    const minutes = this.typedMilliseconds / 60_000;
    return {
      correctWords, totalWords: asked.length,
      accuracy: asked.length ? Math.round(correctWords / asked.length * 100) : 0,
      // A "word" is five characters, as in every typing test.
      wordsPerMinute: minutes > 0 ? Math.round(this.typedCharacters / 5 / minutes) : null,
      hardLines: [...new Map(this.lines.map(line => [line.text, line.words.filter(missed).length] as const)).entries()]
        .filter(([, count]) => count > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([text]) => text),
      missedWords: [...new Set(asked.filter(missed).map(word => word.text.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")))],
    };
  }

  private accept(word: SongWord, now: number): PlayerCommand {
    word.status = "right";
    this.draft = "";
    this.wrong = false;
    if (this.word) return "none";
    if (this.lineTypingSince !== null) this.typedMilliseconds += Math.max(0, now - this.lineTypingSince);
    return this.lineDone();
  }

  private settlePending(): void {
    for (const word of this.line?.words ?? []) if (word.status === "pending") word.status = "skipped";
  }

  private lineDone(): PlayerCommand {
    this.lineTypingSince = null;
    this.draft = "";
    this.wrong = false;
    // Finished before the line ends: the music goes on without any pause.
    return this.waiting ? this.advance() : "none";
  }

  private advance(): PlayerCommand {
    this.waiting = false;
    this.released = false;
    this.lineTypingSince = null;
    this.draft = "";
    this.wrong = false;
    if (this.index + 1 < this.lines.length) { this.index += 1; return "play"; }
    this.finished = true;
    return "finish";
  }
}
