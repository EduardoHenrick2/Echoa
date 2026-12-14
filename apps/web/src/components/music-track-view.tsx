"use client";

import Link from "next/link";
import { EchoaBrand } from "@/components/echoa-brand";
import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, AudioLines, Check, Music2, Pause, Play, ShieldCheck } from "lucide-react";
import styles from "./music-vocabulary.module.css";
import trackStyles from "./music-track.module.css";
import { PixelBadge, PixelButton, PixelErrorState, PixelLoadingState, PixelPanel, PixelSectionHeader } from "@/components/pixel-ui";
import { useUiLanguage, useUiText } from "@/lib/ui-language-provider";
import type { UiDictionary } from "@/lib/ui-language";

type Track = {
  code: string; title: string; artist: string; description: string; tempoBpm: number; activityCode: string;
  exercise: { question: string; gapWord: string; choices: string[] };
  lyrics: { position: number; text: string }[];
  vocabulary: { term: string; meaning: string; example: string }[];
  rights: { audioRights: string; lyricsRights: string; translationRights: string; aiProcessingAllowed: boolean; sourceKind: string };
};
type Attempt = { attemptId: string; status: string; score: number | null };

const EN: UiDictionary = {
  "Não foi possível validar a sessão.": "Could not validate your session.", "Entre na sua conta para abrir esta faixa.": "Sign in to open this track.",
  "Esta faixa não foi encontrada no catálogo.": "This track could not be found in the catalog.", "Esta faixa está temporariamente indisponível.": "This track is temporarily unavailable.",
  "Erro ao carregar a faixa.": "Error loading the track.", "A voz do navegador não está disponível neste dispositivo.": "Browser speech is unavailable on this device.",
  "A voz será reproduzida sem acompanhamento musical neste dispositivo.": "Speech will play without musical backing on this device.", "A voz do navegador não conseguiu reproduzir a faixa.": "Browser speech could not play the track.",
  "Não foi possível iniciar o exercício da faixa.": "Could not start the track exercise.", "Falha ao iniciar o exercício.": "Error starting the exercise.", "Não foi possível salvar a conclusão.": "Could not save the completion.",
  "Falha ao concluir o exercício.": "Error completing the exercise.", "Não foi possível verificar a resposta.": "Could not check your answer.", "Falha ao verificar a resposta.": "Error checking your answer.",
  "Este termo já está no seu vocabulário.": "This term is already in your vocabulary.", "Entre na sua conta para salvar palavras.": "Sign in to save words.", "Não foi possível salvar esta palavra. Tente novamente.": "Could not save this word. Try again.",
  "Adicionada ao seu vocabulário.": "Added to your vocabulary.", "Falha ao salvar a palavra.": "Error saving the word.", "Catálogo de música": "Music catalog", "Carregando faixa…": "Loading track…",
  "Não foi possível abrir a faixa": "Could not open the track", "Entrar": "Sign in", "Voltar ao catálogo": "Back to catalog", "Tentar novamente": "Try again",
  "FAIXA ORIGINAL · {tempo} BPM": "ORIGINAL TRACK · {tempo} BPM", "Parar": "Stop", "Ouvir faixa": "Play track", "sintetizada neste navegador": "synthesized in this browser",
  "O acompanhamento é gerado localmente. A leitura das letras usa a voz inglesa configurada no navegador/dispositivo. Nenhum microfone, áudio do aluno ou conteúdo externo é usado.": "The backing is generated locally. Lyrics are spoken using the English voice configured in your browser/device. No microphone, learner audio, or external content is used.",
  "Complete o verso": "Complete the line", "Exercício concluído": "Exercise complete", "Seu resultado foi salvo como evidência de Listening.": "Your result was saved as Listening evidence.",
  "Começar exercício": "Start exercise", "Verificar resposta": "Check answer", "Finalizar e salvar resultado": "Finish and save result", "Palavras da faixa": "Words from this track",
  "Salvando…": "Saving…", "Adicionar ao vocabulário": "Add to vocabulary", "Direitos e origem": "Rights and source", "Áudio:": "Audio:", "Letra:": "Lyrics:", "Tradução:": "Translation:", "Fonte:": "Source:",
  "Audio rights": "Audio rights", "Original Echoa audio synthesized locally.": "Original Echoa audio synthesized locally.", "Lyrics rights": "Lyrics rights", "Original Echoa lyrics.": "Original Echoa lyrics.", "Translation rights": "Translation rights", "AI processing allowed": "AI processing allowed", "Source kind": "Source kind",
  "Origem Echoa": "Echoa original", "Licenciado": "Licensed", "Sem uso de dados externos": "No external data used",
  "Faixa inexistente": "Track not found", "A faixa não foi encontrada.": "The track was not found.", "A faixa está temporariamente indisponível.": "The track is temporarily unavailable.",
  "amarrar (cadarços)": "to tie (shoelaces)", "mais longe; adiante": "farther; ahead", "o próprio caminho": "one's own way",
};

async function csrfToken() {
  const response = await fetch("/api/echoa/auth/csrf", { cache: "no-store" });
  if (!response.ok) throw new Error("Não foi possível validar a sessão.");
  return (await response.json() as { requestToken: string }).requestToken;
}

function synthesizeBacking(context: AudioContext, beat: number) {
  const notes = [261.63, 329.63, 392, 329.63, 293.66, 349.23, 440, 349.23];
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = "sine";
  oscillator.frequency.value = notes[beat % notes.length];
  gain.gain.setValueAtTime(0.0001, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.035, context.currentTime + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.34);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + 0.36);
}

export default function MusicTrackView({ trackCode }: { trackCode: string }) {
  const { language } = useUiLanguage();
  const t = useUiText(EN);
  const [track, setTrack] = useState<Track | null>(null);
  const [error, setError] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [trackMissing, setTrackMissing] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [activeLine, setActiveLine] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [answer, setAnswer] = useState("");
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [feedback, setFeedback] = useState("");
  const [complete, setComplete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [savingTerm, setSavingTerm] = useState<string | null>(null);
  const [savedTerms, setSavedTerms] = useState<Record<string, string>>({});
  const contextRef = useRef<AudioContext | null>(null);
  const beatTimerRef = useRef<number | null>(null);
  const nextLineTimerRef = useRef<number | null>(null);
  const playSessionRef = useRef(0);

  const stopPlayback = useCallback(() => {
    playSessionRef.current += 1;
    if (beatTimerRef.current !== null) window.clearInterval(beatTimerRef.current);
    if (nextLineTimerRef.current !== null) window.clearTimeout(nextLineTimerRef.current);
    beatTimerRef.current = null; nextLineTimerRef.current = null;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    void contextRef.current?.close(); contextRef.current = null;
    setActiveLine(-1); setPlaying(false);
  }, []);

  useEffect(() => {
    let active = true;
    void fetch(`/api/echoa/music/tracks/${trackCode}`, { cache: "no-store" }).then(async response => {
      if (response.status === 401) {
        if (active) setNeedsLogin(true);
        throw new Error("Entre na sua conta para abrir esta faixa.");
      }
      if (response.status === 404) {
        if (active) setTrackMissing(true);
        throw new Error("Esta faixa não foi encontrada no catálogo.");
      }
      if (!response.ok) throw new Error("Esta faixa está temporariamente indisponível.");
      const data = await response.json() as Track;
      if (active) setTrack(data);
    }).catch(cause => { if (active) setError(cause instanceof Error ? cause.message : "Erro ao carregar a faixa."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; stopPlayback(); };
  }, [trackCode, loadAttempt, stopPlayback]);

  function retryLoad() {
    setError("");
    setNeedsLogin(false);
    setTrackMissing(false);
    setLoading(true);
    setLoadAttempt(attemptNumber => attemptNumber + 1);
  }

  function startPlayback() {
    if (!track) return;
    stopPlayback();
    const session = playSessionRef.current;
    let backingWarning = false;
    try {
      const context = new AudioContext(); contextRef.current = context; void context.resume();
      const interval = 60_000 / track.tempoBpm / 2;
      let beat = 0;
      synthesizeBacking(context, beat++);
      beatTimerRef.current = window.setInterval(() => {
        if (contextRef.current) synthesizeBacking(contextRef.current, beat++);
      }, interval);
    } catch { backingWarning = true; }
    if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
      setError("A voz do navegador não está disponível neste dispositivo."); stopPlayback(); return;
    }
    setError(backingWarning ? "A voz será reproduzida sem acompanhamento musical neste dispositivo." : ""); setPlaying(true);
    const playLine = (index: number) => {
      if (!track || session !== playSessionRef.current) return;
      if (index >= track.lyrics.length) { stopPlayback(); return; }
      setActiveLine(index);
      const utterance = new SpeechSynthesisUtterance(track.lyrics[index].text);
      utterance.lang = "en-US"; utterance.rate = 0.9;
      utterance.onend = () => {
        if (session === playSessionRef.current) nextLineTimerRef.current = window.setTimeout(() => playLine(index + 1), 220);
      };
      utterance.onerror = () => { if (session === playSessionRef.current) { setError("A voz do navegador não conseguiu reproduzir a faixa."); stopPlayback(); } };
      window.speechSynthesis.speak(utterance);
    };
    playLine(0);
  }

  async function startAttempt() {
    if (!track) return;
    setBusy(true); setError("");
    try {
      const token = await csrfToken();
      const response = await fetch(`/api/echoa/activities/${track.activityCode}/attempts`, {
        method: "POST", headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": token, "Idempotency-Key": `music-${track.code}-${crypto.randomUUID()}` },
        body: JSON.stringify({ dailyPlanItemId: null }),
      });
      if (!response.ok) throw new Error("Não foi possível iniciar o exercício da faixa.");
      setAttempt(await response.json() as Attempt);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Falha ao iniciar o exercício."); }
    finally { setBusy(false); }
  }

  async function finishAttempt() {
    if (!attempt) return;
    setBusy(true); setError("");
    try {
      const token = await csrfToken();
      const response = await fetch(`/api/echoa/attempts/${attempt.attemptId}/complete`, { method: "POST", headers: { "X-CSRF-TOKEN": token } });
      if (!response.ok) throw new Error("Não foi possível salvar a conclusão.");
      setComplete(true);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Falha ao concluir o exercício."); }
    finally { setBusy(false); }
  }

  async function submitAnswer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!track || !attempt || !answer) return;
    setBusy(true); setError("");
    try {
      const token = await csrfToken();
      const response = await fetch(`/api/echoa/attempts/${attempt.attemptId}/answer`, {
        method: "PUT", headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": token },
        body: JSON.stringify({ answer }),
      });
      if (!response.ok) throw new Error("Não foi possível verificar a resposta.");
      const result = await response.json() as { isCorrect: boolean; feedback: string };
      setFeedback(result.feedback);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Falha ao verificar a resposta."); }
    finally { setBusy(false); }
  }

  async function saveVocabularyItem(item: Track["vocabulary"][number]) {
    if (savingTerm !== null) return;
    setSavingTerm(item.term); setError("");
    try {
      const token = await csrfToken();
      const response = await fetch("/api/echoa/vocabulary/cards", {
        method: "POST", headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": token },
        body: JSON.stringify({ term: item.term, meaning: item.meaning }),
      });
      if (response.status === 409) {
        setSavedTerms(current => ({ ...current, [item.term]: "Este termo já está no seu vocabulário." }));
        return;
      }
      if (response.status === 401) throw new Error("Entre na sua conta para salvar palavras.");
      if (!response.ok) throw new Error("Não foi possível salvar esta palavra. Tente novamente.");
      setSavedTerms(current => ({ ...current, [item.term]: "Adicionada ao seu vocabulário." }));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Falha ao salvar a palavra."); }
    finally { setSavingTerm(null); }
  }

  return <main className={trackStyles.shell}>
    <header className={trackStyles.topbar}><EchoaBrand href="/" /><Link className={trackStyles.back} href="/musicas"><ArrowLeft size={17}/> {t("Catálogo de música")}</Link></header>
    <div className={trackStyles.content}>
      {loading ? <PixelLoadingState label={t("Carregando faixa…")} /> : error && !track ? <PixelErrorState title={t("Não foi possível abrir a faixa")} action={needsLogin
        ? <PixelButton href="/entrar">{t("Entrar")} <ArrowRight size={16}/></PixelButton>
        : trackMissing ? <PixelButton href="/musicas">{t("Voltar ao catálogo")} <ArrowRight size={16}/></PixelButton>
          : <PixelButton type="button" onClick={retryLoad}>{t("Tentar novamente")} <ArrowRight size={16}/></PixelButton>}>{t(error)}</PixelErrorState> : track && <>
        <PixelSectionHeader headingLevel="h1" eyebrow={t("FAIXA ORIGINAL · {tempo} BPM", { tempo: new Intl.NumberFormat(language).format(track.tempoBpm) })} title={t(track.title)} description={t(track.description)} icon={<Music2 />} />
        <PixelPanel className={trackStyles.player}>
          <div className={trackStyles.playerControls}>
            <PixelButton type="button" onClick={playing ? stopPlayback : startPlayback}>
              {playing ? <Pause size={19}/> : <Play size={19} fill="currentColor"/>}{playing ? t("Parar") : t("Ouvir faixa")}
            </PixelButton>
            <span className={trackStyles.artist}>{track.artist} · {t("sintetizada neste navegador")}</span><PixelBadge tone="cyan">{new Intl.NumberFormat(language).format(track.tempoBpm)} BPM</PixelBadge>
          </div>
          <div className={trackStyles.lyrics} data-lyrics="" aria-live="polite">{track.lyrics.map((line, index) => <p className={index === activeLine ? trackStyles.activeLine : ""} data-active={index === activeLine ? "true" : undefined} key={line.position}>{line.text.replace(new RegExp(track.exercise.gapWord, "i"), index === 0 ? "_____" : track.exercise.gapWord)}</p>)}</div>
          <p className={trackStyles.privacy}>{t("O acompanhamento é gerado localmente. A leitura das letras usa a voz inglesa configurada no navegador/dispositivo. Nenhum microfone, áudio do aluno ou conteúdo externo é usado.")}</p>
        </PixelPanel>
        <div className={trackStyles.studyGrid}>
          <PixelPanel className={trackStyles.exercise}>
            <PixelSectionHeader title={t("Complete o verso")} icon={<AudioLines />} />
            <p className={trackStyles.question}>{t(track.exercise.question)}</p>
            {complete ? <div className={trackStyles.complete}><Check size={21}/><div><strong>{t("Exercício concluído")}</strong><span>{t(feedback)} {t("Seu resultado foi salvo como evidência de Listening.")}</span></div></div> : !attempt ? <PixelButton type="button" onClick={() => void startAttempt()} disabled={busy}>{t("Começar exercício")} <ArrowRight size={16}/></PixelButton> : <form className={trackStyles.choices} onSubmit={submitAnswer}>
              {track.exercise.choices.map(choice => <label className={answer === choice ? trackStyles.choiceSelected : ""} key={choice}><input type="radio" name="lyric-choice" value={choice} checked={answer === choice} onChange={() => setAnswer(choice)}/>{t(choice)}</label>)}
              <PixelButton type="submit" disabled={busy || !answer}>{t("Verificar resposta")} <Check size={16}/></PixelButton>
              {feedback && <p className={`${trackStyles.feedback} ${answer.trim().toLowerCase() === track.exercise.gapWord ? trackStyles.correct : trackStyles.incorrect}`} role="status">{t(feedback)}</p>}
              {feedback && <PixelButton className={trackStyles.finish} variant="secondary" type="button" onClick={() => void finishAttempt()} disabled={busy}>{t("Finalizar e salvar resultado")}</PixelButton>}
            </form>}
          </PixelPanel>
          <PixelPanel className={trackStyles.vocabulary}>
            <PixelSectionHeader title={t("Palavras da faixa")} icon={<Music2 />} />
            {track.vocabulary.map(item => <article className={styles.item} key={item.term}><strong>{item.term}</strong><span>{t(item.meaning)}</span><p>{t(item.example)}</p>{savedTerms[item.term] ? <span className={styles.saved} role="status">{t(savedTerms[item.term])}</span> : <button className={styles.saveButton} type="button" onClick={() => void saveVocabularyItem(item)} disabled={savingTerm !== null}><Check size={14}/>{savingTerm === item.term ? t("Salvando…") : t("Adicionar ao vocabulário")}</button>}</article>)}
          </PixelPanel>
        </div>
        <details className={trackStyles.rights}><summary><ShieldCheck size={16}/> {t("Direitos e origem")}</summary><p><strong>{t("Áudio:")}</strong> {t(track.rights.audioRights)}</p><p><strong>{t("Letra:")}</strong> {t(track.rights.lyricsRights)}</p><p><strong>{t("Tradução:")}</strong> {t(track.rights.translationRights)}</p><p><strong>{t("Fonte:")}</strong> {t(track.rights.sourceKind)}</p></details>
        {error && <p className={trackStyles.error} role="alert">{t(error)}</p>}
      </>}
    </div>
  </main>;
}
