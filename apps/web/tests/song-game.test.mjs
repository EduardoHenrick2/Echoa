import assert from "node:assert/strict";
import { test } from "node:test";
import { SongGame, buildLines, guessSong, normalizeWord, parseSyncedLyrics, parseVideoId, rankVersions } from "../src/lib/song-game.ts";

// Original sentences written for these tests; not lyrics of any song.
const lrc = "[ar:Test]\n[00:10.00] Paper boats are drifting\n[00:14.00]\n[00:20.50] Don't wake the river";
const lines = parseSyncedLyrics(lrc, 60);
const typeLine = (game, text, now = 0) => text.split(" ").map((word, index) => game.type(word, now + index * 500)).at(-1);

test("reads every common YouTube address and rejects other sites", () => {
  for (const url of ["https://www.youtube.com/watch?v=abcdefghijk&t=3s", "youtu.be/abcdefghijk?si=x", "https://m.youtube.com/shorts/abcdefghijk", "https://music.youtube.com/watch?v=abcdefghijk", "abcdefghijk"])
    assert.equal(parseVideoId(url), "abcdefghijk", url);
  for (const url of ["", "https://evil.example/watch?v=abcdefghijk", "https://youtube.com.evil.example/watch?v=abcdefghijk", "https://youtube.com/watch?v=short", "not a link"])
    assert.equal(parseVideoId(url), null, url);
});

test("separates artist and song from the video title", () => {
  assert.deepEqual(guessSong("The Example Band - Paper Boats (Official Video) [HD]", "ExampleVEVO"), { artist: "The Example Band", title: "Paper Boats" });
  assert.deepEqual(guessSong("Paper Boats", "The Example Band - Topic"), { artist: "The Example Band", title: "Paper Boats" });
  assert.deepEqual(guessSong("Band - Song (feat. Someone)", "x"), { artist: "Band", title: "Song (feat. Someone)" });
});

test("uses the next timestamp, even an empty one, as the end of a line", () => {
  assert.deepEqual(lines, [
    { start: 10, end: 14, text: "Paper boats are drifting" },
    { start: 20.5, end: 35.5, text: "Don't wake the river" },
  ]);
});

test("handles repeated timestamps, offsets, instrumental marks and lines after the video ends", () => {
  assert.deepEqual(parseSyncedLyrics("[00:05.00][00:15.00] Again\n[00:10.00] ♪", 60).map(line => [line.start, line.end]), [[5, 10], [15, 30]]);
  assert.equal(parseSyncedLyrics("[offset:+500]\n[00:05.00] Early", 60)[0].start, 4.5);
  assert.deepEqual(parseSyncedLyrics("[01:30.00] Too late", 60), []);
  assert.deepEqual(parseSyncedLyrics("plain text without times", 60), []);
});

test("ignores case, accents and punctuation", () => {
  assert.equal(normalizeWord("“Don’t”,"), "dont");
  assert.equal(normalizeWord("Café!"), "cafe");
});

test("prefers the lyrics version closest to the video duration and drops unsynced and repeated ones", () => {
  const ranked = rankVersions([
    { id: 1, artistName: "A", trackName: "T", duration: 240, syncedLyrics: lrc },
    { id: 2, artistName: "A", trackName: "T", duration: 181, syncedLyrics: lrc.replace("Paper", "Tiny") },
    { id: 4, artistName: "A", trackName: "T", duration: 182, syncedLyrics: lrc.replace("Paper", "Tiny") },
    { id: 3, artistName: "A", trackName: "T", duration: 180, syncedLyrics: null },
  ], 180);
  assert.deepEqual(ranked.map(item => item.id), [2, 1]);
  assert.deepEqual(rankVersions({ message: "error" }, 180), []);
});

test("does not pause when the line is typed before it ends", () => {
  const game = new SongGame(lines, "full");
  assert.equal(game.tick(11), "none");
  assert.equal(typeLine(game, "paper boats are drifting"), "none");
  assert.equal(game.tick(14), "none");
  assert.equal(game.index, 1);
});

test("pauses at the end of an unfinished line and resumes only when it is right", () => {
  const game = new SongGame(lines, "full");
  typeLine(game, "paper boats");
  assert.equal(game.tick(13.9), "none");
  assert.equal(game.tick(14.05), "pause");
  assert.equal(game.tick(14.05), "none");
  assert.equal(game.type("arx", 0), "none");
  assert.equal(game.wrong, true);
  assert.equal(game.waiting, true);
  game.type("are", 0);
  assert.equal(game.type("Drifting!", 0), "play");
  assert.equal(game.index, 1);
});

test("finishes the song and measures accuracy, speed and hard lines", () => {
  const game = new SongGame(lines, "full");
  typeLine(game, "paper boats are drifting", 0);
  game.tick(14);
  game.type("x", 10_000);
  typeLine(game, "dont wake the", 10_000);
  assert.equal(game.tick(35.5), "pause");
  assert.equal(game.type("river", 13_000), "finish");
  const result = game.result();
  assert.deepEqual([result.correctWords, result.totalWords, result.accuracy], [7, 8, 88]);
  assert.deepEqual(result.hardLines, ["Don't wake the river"]);
  assert.deepEqual(result.missedWords, ["don't"]);
  assert.equal(result.wordsPerMinute, Math.round((21 + 16) / 5 / (4500 / 60_000)));
});

test("repeating a line has no penalty and skipping counts as missed", () => {
  const game = new SongGame(lines, "full");
  game.tick(14);
  assert.equal(game.repeat(), "rewind");
  assert.equal(game.tick(10), "none");
  assert.equal(game.result().totalWords, 0);
  assert.equal(game.skip(), "none");
  assert.equal(game.result().correctWords, 0);
  assert.equal(game.result().totalWords, 4);
  game.tick(14);
  game.tick(35.5);
  assert.equal(game.skip(), "finish");
});

test("returns to the pending line after a jump forward, and respects the video's own play button", () => {
  const game = new SongGame(lines, "full");
  assert.equal(game.tick(30), "rewind");
  assert.equal(game.tick(14), "pause");
  game.playedByLearner();
  assert.equal(game.tick(18), "none");
  assert.equal(game.index, 0);
  assert.equal(game.tick(20.5), "none");
  assert.equal(game.index, 1);
  assert.equal(game.result().totalWords, 4);
});

test("fill hides about one word in four and choose offers distinct options including the answer", () => {
  const fill = buildLines(lines, "fill", () => 0.3);
  assert.deepEqual(fill.map(line => line.words.filter(word => word.status === "pending").length), [1, 1]);
  const game = new SongGame(lines, "choose", () => 0.3);
  const { options, answer } = game.word;
  assert.equal(options.length, 4);
  assert.equal(new Set(options.map(normalizeWord)).size, 4);
  const wrong = options.find(option => normalizeWord(option) !== answer);
  game.choose(wrong);
  assert.equal(game.word.options.includes(wrong), false);
  game.choose(options.find(option => normalizeWord(option) === answer));
  assert.equal(game.word, null);
  assert.equal(game.result().correctWords, 0);
});
