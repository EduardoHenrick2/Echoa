"use client";

import { useCallback, useEffect, useReducer, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Music2, Play, RotateCcw, SkipForward } from "lucide-react";
import { EchoaBrand } from "@/components/echoa-brand";
import { PixelBadge, PixelButton, PixelErrorState, PixelLoadingState, PixelPanel, PixelProgress, PixelSectionHeader } from "@/components/pixel-ui";
import { SongGame, guessSong, parseVideoId, rankVersions, type LyricsVersion, type PlayerCommand, type SongMode, type SongResult } from "@/lib/song-game";
import { PLAYING, loadYouTubeApi, type YouTubePlayer } from "@/lib/youtube-player";
import { useUiText } from "@/lib/ui-language-provider";
import type { UiDictionary } from "@/lib/ui-language";
import styles from "./song-game.module.css";

const EN: UiDictionary = {
  "Voltar às músicas": "Back to music", "MÚSICA DO YOUTUBE": "YOUTUBE SONG", "Digite a música": "Type the song",
  "O vídeo espera você acertar cada verso.": "The video waits until you get each line right.", "Carregando…": "Loading…",
  "Entre para continuar": "Sign in to continue", "Entre na sua conta para jogar com músicas do YouTube.": "Sign in to play with YouTube songs.", "Entrar": "Sign in",
  "Recurso indisponível": "Feature unavailable", "As músicas do YouTube não estão liberadas para esta conta.": "YouTube songs are not enabled for this account.",
  "Não foi possível abrir": "Could not open", "A Echoa não respondeu. Tente novamente.": "Echoa did not respond. Try again.", "Tentar novamente": "Try again",
  "Link do vídeo no YouTube": "YouTube video link", "Carregar vídeo": "Load video", "Este não é um link de vídeo do YouTube.": "This is not a YouTube video link.",
  "O dono deste vídeo não permite tocá-lo fora do YouTube. Tente outra versão da música.": "The owner of this video does not allow playing it outside YouTube. Try another version of the song.",
  "Este vídeo não existe ou é privado.": "This video does not exist or is private.", "O YouTube não conseguiu tocar este vídeo.": "YouTube could not play this video.",
  "O YouTube não carregou. Confira a internet ou o bloqueador de anúncios.": "YouTube did not load. Check your connection or ad blocker.",
  "Artista": "Artist", "Música": "Song", "Buscar letra": "Find lyrics", "Buscando a letra…": "Finding the lyrics…",
  "Não achei letra sincronizada. Corrija o artista e a música e busque de novo.": "No synced lyrics found. Correct the artist and song and search again.",
  "O serviço de letras está ocupado. Espere um pouco e busque de novo.": "The lyrics service is busy. Wait a moment and search again.",
  "O serviço de letras não respondeu. Busque de novo.": "The lyrics service did not respond. Search again.",
  "Versão da letra": "Lyrics version", "Modo": "Mode", "Escolher": "Choose", "Completar": "Fill in", "Verso inteiro": "Whole line",
  "4 opções por palavra": "4 options per word", "digite 1 em cada 4 palavras": "type 1 in 4 words", "digite tudo": "type everything",
  "Começar": "Start", "Letra adiantada": "Lyrics are early", "Letra atrasada": "Lyrics are late", "Ajuste da letra": "Lyrics timing",
  "Verso": "Line", "de": "of", "Digite a próxima palavra": "Type the next word", "palavra a completar": "word to fill in", "O vídeo está esperando você": "The video is waiting for you",
  "Repetir verso": "Repeat line", "Pular verso": "Skip line", "Terminar agora": "Finish now", "Verso completo!": "Line complete!", "Ainda não. Continue tentando.": "Not yet. Keep trying.",
  "RESULTADO": "RESULT", "Acertos de primeira": "Right on the first try", "Palavras por minuto": "Words per minute", "Tempo de prática": "Practice time",
  "Versos mais difíceis": "Hardest lines", "Salvando…": "Saving…", "A prática não foi salva.": "The practice was not saved.", "Salvar de novo": "Save again",
  "Prática salva": "Practice saved", "e enviada ao Rastro de Carreira.": "and sent to Rastro de Carreira.",
  "mas ainda não chegou ao Rastro. Ela vai junto no próximo envio.": "but it has not reached Rastro yet. It will go with the next update.",
  "O envio ao Rastro ainda não está configurado.": "Sending to Rastro is not configured yet.",
  "Nenhuma palavra foi respondida, então não há prática para salvar.": "No word was answered, so there is no practice to save.",
  "Jogar de novo": "Play again", "Outra música": "Another song", "Guardar palavra no vocabulário": "Save a word to vocabulary", "Palavra": "Word", "Significado": "Meaning", "Guardar": "Save",
  "Palavra guardada.": "Word saved.", "Essa palavra já está no seu vocabulário.": "That word is already in your vocabulary.", "Não foi possível guardar a palavra.": "Could not save the word.",
  "Letras de": "Lyrics from", "A letra fica só neste navegador durante o jogo.": "Lyrics stay in this browser only while you play.",
};

const MODES: { value: SongMode; label: string; hint: string }[] = [
  { value: "choose", label: "Escolher", hint: "4 opções por palavra" },
  { value: "fill", label: "Completar", hint: "digite 1 em cada 4 palavras" },
  { value: "full", label: "Verso inteiro", hint: "digite tudo" },
];

type Access = "loading" | "login" | "denied" | "error" | "ready";
type Save = { state: "saving" } | { state: "failed" } | { state: "empty" } | { state: "saved"; xp: number; rastro: string | null };
type Finished = { result: SongResult; seconds: number; key: string };

const delayKey = (videoId: string) => `echoa.song-delay.${videoId}`;
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

function readDelay(videoId: string): number {
  try { return Number(localStorage.getItem(delayKey(videoId))) || 0; } catch { return 0; }
}

async function post(path: string, body: unknown, key?: string): Promise<Response> {
  const csrf = await fetch("/api/echoa/auth/csrf", { cache: "no-store" });
  if (!csrf.ok) throw new Error("csrf");
  const { requestToken } = await csrf.json() as { requestToken: string };
  return fetch(`/api/echoa/${path}`, {
    method: "POST", body: JSON.stringify(body),
    headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": requestToken, ...(key ? { "Idempotency-Key": key } : {}) },
  });
}

export default function SongGameView() {
  const t = useUiText(EN);
  const [access, setAccess] = useState<Access>("loading");
  const [accessAttempt, setAccessAttempt] = useState(0);
  const [link, setLink] = useState("");
  const [videoId, setVideoId] = useState("");
  const [videoReady, setVideoReady] = useState(false);
  const [videoError, setVideoError] = useState("");
  const [artist, setArtist] = useState("");
  const [title, setTitle] = useState("");
  const [searching, setSearching] = useState(false);
  const [lyricsError, setLyricsError] = useState("");
  const [versions, setVersions] = useState<LyricsVersion[]>([]);
  const [versionId, setVersionId] = useState(0);
  const [mode, setMode] = useState<SongMode>("fill");
  const [delay, setDelay] = useState(0);
  const [game, setGame] = useState<SongGame | null>(null);
  const [finished, setFinished] = useState<Finished | null>(null);
  const [save, setSave] = useState<Save | null>(null);
  const [, refresh] = useReducer((count: number) => count + 1, 0);

  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YouTubePlayer | null>(null);
  const playing = useRef(false);
  const pausedAt = useRef(0);
  const seek = useRef<{ target: number; until: number } | null>(null);
  const activeSeconds = useRef(0);
  const lastInput = useRef(0);
  const currentGame = useRef<SongGame | null>(null);
  const searchNumber = useRef(0);
  const wordInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    void fetch("/api/echoa/rastro/status", { cache: "no-store" })
      .then(response => { if (active) setAccess(response.ok ? "ready" : response.status === 401 ? "login" : response.status === 404 ? "denied" : "error"); })
      .catch(() => { if (active) setAccess("error"); });
    return () => { active = false; };
  }, [accessAttempt]);

  const findLyrics = useCallback(async (searchArtist: string, searchTitle: string) => {
    const number = ++searchNumber.current;
    setSearching(true); setLyricsError(""); setVersions([]);
    let found: LyricsVersion[] = [];
    let problem = "";
    try {
      const query = new URLSearchParams({ track_name: searchTitle.trim(), artist_name: searchArtist.trim() });
      const response = await fetch(`https://lrclib.net/api/search?${query}`, { signal: AbortSignal.timeout(20_000), credentials: "omit", referrerPolicy: "no-referrer" });
      if (response.status === 429) problem = "O serviço de letras está ocupado. Espere um pouco e busque de novo.";
      else if (!response.ok) throw new Error("lyrics");
      else {
        found = rankVersions(await response.json(), player.current?.getDuration() ?? 0);
        if (!found.length) problem = "Não achei letra sincronizada. Corrija o artista e a música e busque de novo.";
      }
    } catch { problem = "O serviço de letras não respondeu. Busque de novo."; }
    if (number !== searchNumber.current) return;
    setVersions(found); setVersionId(found[0]?.id ?? 0); setLyricsError(problem); setSearching(false);
  }, []);

  useEffect(() => {
    if (!videoId || !host.current) return;
    let active = true;
    let created: YouTubePlayer | null = null;
    const container = host.current;
    // The API replaces the element it receives, so it never gets one managed by React.
    const slot = document.createElement("div");
    container.append(slot);
    void loadYouTubeApi().then(api => {
      if (!active) return;
      created = new api.Player(slot, {
        videoId, width: "100%", height: "100%", playerVars: { playsinline: 1, rel: 0, cc_load_policy: 0 },
        events: {
          onReady: ({ target }) => {
            if (!active) return;
            player.current = target;
            setVideoReady(true);
            const data = target.getVideoData?.();
            const guess = guessSong(data?.title ?? "", data?.author ?? "");
            setArtist(guess.artist); setTitle(guess.title);
            if (guess.title) void findLyrics(guess.artist, guess.title);
          },
          onStateChange: ({ data }) => {
            playing.current = data === PLAYING;
            // Ignore a late "playing" event that was already on its way when the game paused the video.
            if (data === PLAYING && performance.now() - pausedAt.current > 700) currentGame.current?.playedByLearner();
          },
          onError: ({ data }) => {
            if (!active) return;
            setVideoError(data === 101 || data === 150 ? "O dono deste vídeo não permite tocá-lo fora do YouTube. Tente outra versão da música."
              : data === 100 || data === 2 ? "Este vídeo não existe ou é privado." : "O YouTube não conseguiu tocar este vídeo.");
          },
        },
      });
    }).catch(() => { if (active) setVideoError("O YouTube não carregou. Confira a internet ou o bloqueador de anúncios."); });
    return () => {
      active = false;
      player.current = null; playing.current = false;
      created?.destroy();
      container.replaceChildren();
    };
  }, [videoId, findLyrics]);

  const saveResult = useCallback(async (done: Finished) => {
    setSave({ state: "saving" });
    try {
      const response = await post("music/youtube/sessions", {
        artist: artist.trim().slice(0, 200) || "YouTube", title: title.trim().slice(0, 200) || "YouTube", mode,
        correctWords: done.result.correctWords, totalWords: done.result.totalWords, durationSeconds: done.seconds,
      }, done.key);
      if (!response.ok) throw new Error("save");
      const saved = await response.json() as { xpAwarded: number; rastroStatus: string | null };
      setSave({ state: "saved", xp: saved.xpAwarded, rastro: saved.rastroStatus });
    } catch { setSave({ state: "failed" }); }
  }, [artist, title, mode]);

  const finish = useCallback((ended: SongGame) => {
    player.current?.pauseVideo();
    currentGame.current = null;
    const done = { result: ended.result(), seconds: Math.min(14_400, Math.max(1, Math.round(activeSeconds.current))), key: crypto.randomUUID() };
    setGame(null); setFinished(done);
    if (done.result.totalWords > 0) void saveResult(done); else setSave({ state: "empty" });
  }, [saveResult]);

  const run = useCallback((command: PlayerCommand, active: SongGame) => {
    const video = player.current;
    if (command === "pause") { pausedAt.current = performance.now(); video?.pauseVideo(); }
    if (command === "play") video?.playVideo();
    if (command === "rewind" && active.line) {
      const target = Math.max(0, active.line.start + delay);
      seek.current = { target, until: performance.now() + 3000 };
      video?.seekTo(target, true);
      video?.playVideo();
    }
    if (command === "finish") finish(active); else refresh();
  }, [delay, finish]);

  useEffect(() => {
    if (!game) return;
    let previous = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      // Time counts while the song plays or the learner is answering, not while the page is left open.
      if (playing.current || now - lastInput.current < 30_000) activeSeconds.current += Math.min(2, (now - previous) / 1000);
      previous = now;
      const time = player.current?.getCurrentTime() ?? 0;
      if (seek.current) {
        if (Math.abs(time - seek.current.target) > 1 && now < seek.current.until) return;
        seek.current = null;
      }
      const line = game.index;
      const command = game.tick(time - delay);
      if (command !== "none" || line !== game.index) run(command, game);
    }, 60);
    return () => window.clearInterval(timer);
  }, [game, delay, run]);

  const markInput = useCallback(() => { lastInput.current = performance.now(); }, []);

  const lineIndex = game?.index;
  const waiting = game?.waiting;
  const started = Boolean(game);
  useEffect(() => { if (started) window.scrollTo({ top: 0 }); }, [started]);
  useEffect(() => { if (lineIndex !== undefined) wordInput.current?.focus({ preventScroll: true }); }, [lineIndex, waiting]);

  function loadVideo(event: FormEvent) {
    event.preventDefault();
    const id = parseVideoId(link);
    if (!id) { setVideoError("Este não é um link de vídeo do YouTube."); return; }
    if (id === videoId && !videoError) return;
    searchNumber.current += 1;
    setVideoError(""); setVideoReady(false); setVersions([]); setLyricsError(""); setSearching(false);
    setDelay(readDelay(id)); setVideoId(id);
  }

  function changeDelay(step: number) {
    const next = Math.round((delay + step) * 10) / 10;
    setDelay(next);
    try { localStorage.setItem(delayKey(videoId), String(next)); } catch { /* The adjustment still works for this song. */ }
  }

  function start() {
    const version = versions.find(item => item.id === versionId);
    if (!version) return;
    const next = new SongGame(version.lines, mode);
    activeSeconds.current = 0; lastInput.current = 0; seek.current = { target: 0, until: performance.now() + 3000 };
    currentGame.current = next;
    setFinished(null); setSave(null); setGame(next);
    player.current?.seekTo(0, true);
    player.current?.playVideo();
  }

  function another() {
    setFinished(null); setSave(null); setVideoId(""); setVideoReady(false); setVersions([]); setLink(""); setArtist(""); setTitle("");
  }

  function act(action: (active: SongGame) => PlayerCommand) {
    if (!game) return;
    markInput();
    run(action(game), game);
  }

  const body = access === "loading" ? <PixelLoadingState label={t("Carregando…")} />
    : access === "login" ? <PixelErrorState title={t("Entre para continuar")} action={<PixelButton href="/entrar">{t("Entrar")} <ArrowRight size={16} /></PixelButton>}>{t("Entre na sua conta para jogar com músicas do YouTube.")}</PixelErrorState>
    : access === "denied" ? <PixelErrorState title={t("Recurso indisponível")}>{t("As músicas do YouTube não estão liberadas para esta conta.")}</PixelErrorState>
    : access === "error" ? <PixelErrorState title={t("Não foi possível abrir")} action={<PixelButton onClick={() => { setAccess("loading"); setAccessAttempt(count => count + 1); }}>{t("Tentar novamente")}</PixelButton>}>{t("A Echoa não respondeu. Tente novamente.")}</PixelErrorState>
    : null;

  return <main className={`lesson-shell ${styles.shell}`}>
    <header className={`vocabulary-topbar ${styles.topbar}`}><EchoaBrand href="/" /><Link className="vocabulary-back" href="/musicas"><ArrowLeft size={17} /> {t("Voltar às músicas")}</Link></header>
    <div className={`lesson-content ${styles.content} ${game ? styles.playing : ""}`}>
      <PixelSectionHeader headingLevel="h1" eyebrow={t("MÚSICA DO YOUTUBE")} title={t("Digite a música")} description={t("O vídeo espera você acertar cada verso.")} icon={<Music2 />} />
      {body ?? <>
        {!game && !finished && <form className={styles.linkForm} onSubmit={loadVideo}>
          <label htmlFor="song-link">{t("Link do vídeo no YouTube")}
            <input id="song-link" type="text" inputMode="url" autoComplete="off" required value={link} onChange={event => setLink(event.target.value)} placeholder="https://www.youtube.com/watch?v=…" /></label>
          <PixelButton type="submit">{t("Carregar vídeo")} <ArrowRight size={16} /></PixelButton>
        </form>}
        {videoError && <p className={styles.error} role="alert">{t(videoError)}</p>}
        <div className={styles.player} ref={host} hidden={!videoId || Boolean(videoError)} />

        {videoReady && !videoError && !game && !finished && <PixelPanel className={styles.setup}>
          <form className={styles.search} onSubmit={event => { event.preventDefault(); void findLyrics(artist, title); }}>
            <label htmlFor="song-artist">{t("Artista")}<input id="song-artist" maxLength={200} value={artist} onChange={event => setArtist(event.target.value)} /></label>
            <label htmlFor="song-title">{t("Música")}<input id="song-title" maxLength={200} required value={title} onChange={event => setTitle(event.target.value)} /></label>
            <PixelButton type="submit" variant="secondary" disabled={searching}>{t("Buscar letra")}</PixelButton>
          </form>
          {searching && <PixelLoadingState label={t("Buscando a letra…")} />}
          {lyricsError && <p className={styles.error} role="alert">{t(lyricsError)}</p>}
          {versions.length > 0 && <>
            <label htmlFor="song-version">{t("Versão da letra")}
              <select id="song-version" value={versionId} onChange={event => setVersionId(Number(event.target.value))}>
                {versions.map(item => <option key={item.id} value={item.id}>{item.artist} – {item.title} ({clock(item.duration)})</option>)}
              </select></label>
            <fieldset className={styles.modes}><legend>{t("Modo")}</legend>
              {MODES.map(item => <label key={item.value}><input type="radio" name="song-mode" value={item.value} checked={mode === item.value} onChange={() => setMode(item.value)} />
                <span><strong>{t(item.label)}</strong> <small>{t(item.hint)}</small></span></label>)}
            </fieldset>
            <PixelButton onClick={start}>{t("Começar")} <Play size={16} /></PixelButton>
          </>}
        </PixelPanel>}

        {game?.line && <PixelPanel className={styles.game} aria-label={t("Digite a música")}>
          <div className={styles.status}>
            <PixelBadge tone={game.waiting ? "warning" : "cyan"}>{game.waiting ? t("O vídeo está esperando você") : `${t("Verso")} ${game.index + 1} ${t("de")} ${game.lines.length}`}</PixelBadge>
            <PixelProgress value={game.index} max={game.lines.length} label={t("Verso")} valueText={`${game.index + 1} ${t("de")} ${game.lines.length}`} />
          </div>
          <p className={styles.line} lang="en" data-testid="song-line">{game.line.words.map((word, position) => {
            const current = word === game.word;
            return <span key={position} className={[styles.word, word.status !== "given" && styles[word.status], current && styles.current, word.status === "right" && word.failed && styles.corrected].filter(Boolean).join(" ")}>
              {word.status === "pending" ? <><span aria-hidden="true">{"_".repeat(Math.min(12, word.answer.length))}</span><span className={styles.hidden}>{t("palavra a completar")}</span></> : word.text}{" "}
            </span>;
          })}</p>
          {game.word ? game.mode === "choose"
            ? <div className={styles.options}>{game.word.options.map(option =>
              <button type="button" lang="en" key={option} onClick={() => act(active => active.choose(option))}>{option}</button>)}</div>
            : <label className={styles.typing} htmlFor="song-word">{t("Digite a próxima palavra")}
              <input id="song-word" ref={wordInput} lang="en" value={game.draft} aria-invalid={game.wrong} autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false}
                onChange={event => { const { value } = event.target; act(active => active.type(value, performance.now())); }} /></label>
            : <p className={styles.complete}><Check size={18} /> {t("Verso completo!")}</p>}
          <p className={styles.feedback} role="status">{game.wrong ? t("Ainda não. Continue tentando.") : ""}</p>
          <div className={styles.controls}>
            <PixelButton variant="secondary" onClick={() => act(active => active.repeat())}><RotateCcw size={15} /> {t("Repetir verso")}</PixelButton>
            <PixelButton variant="secondary" disabled={!game.word} onClick={() => act(active => active.skip())}><SkipForward size={15} /> {t("Pular verso")}</PixelButton>
            <PixelButton variant="secondary" onClick={() => finish(game)}>{t("Terminar agora")}</PixelButton>
          </div>
          <div className={styles.delay} role="group" aria-label={t("Ajuste da letra")}>
            <button type="button" onClick={() => changeDelay(0.5)}>{t("Letra adiantada")} (+0,5 s)</button>
            <output>{delay > 0 ? "+" : ""}{delay.toFixed(1)} s</output>
            <button type="button" onClick={() => changeDelay(-0.5)}>{t("Letra atrasada")} (−0,5 s)</button>
          </div>
        </PixelPanel>}

        {finished && <PixelPanel className={styles.result}>
          <PixelSectionHeader eyebrow={t("RESULTADO")} title={title || "YouTube"} description={artist} />
          <dl className={styles.numbers}>
            <div><dt>{t("Acertos de primeira")}</dt><dd>{finished.result.accuracy}% <small>({finished.result.correctWords}/{finished.result.totalWords})</small></dd></div>
            {finished.result.wordsPerMinute !== null && <div><dt>{t("Palavras por minuto")}</dt><dd>{finished.result.wordsPerMinute}</dd></div>}
            <div><dt>{t("Tempo de prática")}</dt><dd>{clock(finished.seconds)}</dd></div>
          </dl>
          <SaveStatus save={save} onRetry={() => void saveResult(finished)} t={t} />
          {finished.result.hardLines.length > 0 && <div><h3>{t("Versos mais difíceis")}</h3><ul lang="en">{finished.result.hardLines.map(text => <li key={text}>{text}</li>)}</ul></div>}
          {finished.result.missedWords.length > 0 && <SaveWord words={finished.result.missedWords} t={t} />}
          <div className={styles.controls}>
            <PixelButton onClick={start}>{t("Jogar de novo")} <RotateCcw size={16} /></PixelButton>
            <PixelButton variant="secondary" onClick={another}>{t("Outra música")}</PixelButton>
          </div>
        </PixelPanel>}
        <p className={styles.footnote}>{t("Letras de")} <a href="https://lrclib.net" target="_blank" rel="noreferrer">LRCLIB</a>. {t("A letra fica só neste navegador durante o jogo.")}</p>
      </>}
    </div>
  </main>;
}

type Translate = (text: string) => string;

function SaveStatus({ save, onRetry, t }: { save: Save | null; onRetry: () => void; t: Translate }) {
  if (!save) return null;
  if (save.state === "saving") return <p role="status">{t("Salvando…")}</p>;
  if (save.state === "empty") return <p role="status">{t("Nenhuma palavra foi respondida, então não há prática para salvar.")}</p>;
  if (save.state === "failed") return <div className={styles.error} role="alert">{t("A prática não foi salva.")} <PixelButton variant="secondary" onClick={onRetry}>{t("Salvar de novo")}</PixelButton></div>;
  return <p role="status">{t("Prática salva")} (+{save.xp} XP) {save.rastro === "sent" ? t("e enviada ao Rastro de Carreira.")
    : save.rastro === "not_configured" ? <>. {t("O envio ao Rastro ainda não está configurado.")}</>
      : save.rastro === null ? "" : t("mas ainda não chegou ao Rastro. Ela vai junto no próximo envio.")}</p>;
}

function SaveWord({ words, t }: { words: string[]; t: Translate }) {
  const [term, setTerm] = useState(words[0]);
  const [meaning, setMeaning] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setNotice("");
    try {
      const response = await post("vocabulary/cards", { term, meaning: meaning.trim() });
      if (response.ok) setMeaning("");
      setNotice(response.ok ? "Palavra guardada." : response.status === 409 ? "Essa palavra já está no seu vocabulário." : "Não foi possível guardar a palavra.");
    } catch { setNotice("Não foi possível guardar a palavra."); }
    setBusy(false);
  }

  return <form className={styles.search} onSubmit={submit} aria-label={t("Guardar palavra no vocabulário")}>
    <label htmlFor="song-term">{t("Palavra")}<select id="song-term" lang="en" value={term} onChange={event => setTerm(event.target.value)}>{words.map(word => <option key={word}>{word}</option>)}</select></label>
    <label htmlFor="song-meaning">{t("Significado")}<input id="song-meaning" required maxLength={200} value={meaning} onChange={event => setMeaning(event.target.value)} /></label>
    <PixelButton type="submit" variant="secondary" disabled={busy || !meaning.trim()}>{t("Guardar")}</PixelButton>
    {notice && <p role="status">{t(notice)}</p>}
  </form>;
}
