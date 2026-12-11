"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, AudioLines, Check, CircleAlert, Mic, MicOff, Play, Volume2 } from "lucide-react";
import styles from "./speaking-practice.module.css";

type Activity = { code: string; title: string; introduction: string; question: string; audioText: string | null; practiceOnly: boolean };
type Attempt = { attemptId: string; status: string };
type HistoryItem = { id: string; activityCode: string; completedAt: string };

async function csrfToken() {
  const response = await fetch("/api/echoa/auth/csrf", { cache: "no-store" });
  if (!response.ok) throw new Error("Não foi possível validar sua sessão.");
  return (await response.json() as { requestToken: string }).requestToken;
}

export default function SpeakingPracticeView({ activityCode }: { activityCode: string }) {
  const [activity, setActivity] = useState<Activity | null>(null);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [recording, setRecording] = useState(false);
  const [recordingUrl, setRecordingUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [completed, setCompleted] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordingUrlRef = useRef<string | null>(null);
  const recordingTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  const loadHistory = useCallback(async () => {
    const response = await fetch("/api/echoa/speaking/history", { cache: "no-store" });
    if (!response.ok) throw new Error(response.status === 401 ? "Entre na sua conta para praticar speaking." : "Não foi possível carregar seu histórico.");
    setHistory(await response.json() as HistoryItem[]);
  }, []);

  useEffect(() => {
    let active = true;
    mountedRef.current = true;
    void Promise.all([
      fetch(`/api/echoa/activities/${activityCode}`, { cache: "no-store" }),
      fetch("/api/echoa/speaking/history", { cache: "no-store" }),
    ]).then(async ([activityResponse, historyResponse]) => {
      if (activityResponse.status === 401 || historyResponse.status === 401) throw new Error("Entre na sua conta para praticar speaking.");
      if (!activityResponse.ok || !historyResponse.ok) throw new Error("Esta prática está temporariamente indisponível.");
      const [nextActivity, sessions] = await Promise.all([activityResponse.json(), historyResponse.json()]) as [Activity, HistoryItem[]];
      if (active) { setActivity(nextActivity); setHistory(sessions); }
    }).catch(cause => { if (active) { const message = cause instanceof Error ? cause.message : "Falha ao carregar a prática."; setNeedsLogin(message.startsWith("Entre na sua conta")); setError(message); } })
      .finally(() => { if (active) setLoading(false); });
    return () => {
      active = false;
      mountedRef.current = false;
      window.speechSynthesis?.cancel();
      if (recordingTimerRef.current !== null) window.clearTimeout(recordingTimerRef.current);
      if (recorderRef.current?.state === "recording") {
        recorderRef.current.onstop = null;
        recorderRef.current.ondataavailable = null;
        recorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach(track => track.stop());
      if (recordingUrlRef.current) URL.revokeObjectURL(recordingUrlRef.current);
    };
  }, [activityCode]);

  function playReference() {
    if (!activity?.audioText) return;
    if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") { setError("A voz de referência não está disponível neste navegador."); return; }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(activity.audioText);
    utterance.lang = "en-US";
    utterance.rate = 0.85;
    window.speechSynthesis.speak(utterance);
    setError("");
  }

  async function startPractice() {
    setBusy(true); setError("");
    try {
      const token = await csrfToken();
      const response = await fetch(`/api/echoa/activities/${activityCode}/attempts`, {
        method: "POST", headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": token, "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({ dailyPlanItemId: null }),
      });
      if (response.status === 401) throw new Error("Entre na sua conta para começar a prática.");
      if (!response.ok) throw new Error("Não foi possível iniciar a prática.");
      setAttempt(await response.json() as Attempt);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Falha ao iniciar a prática."); }
    finally { setBusy(false); }
  }

  async function startLocalRecording() {
    setError(""); setNotice("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setNotice("Este navegador não oferece gravação local. Você ainda pode praticar em voz alta e registrar a sessão sem gravar.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mountedRef.current) { stream.getTracks().forEach(track => track.stop()); return; }
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      recorder.ondataavailable = event => { if (event.data.size > 0) chunksRef.current.push(event.data); };
      recorder.onstop = () => {
        if (recordingTimerRef.current !== null) window.clearTimeout(recordingTimerRef.current);
        recordingTimerRef.current = null;
        stream.getTracks().forEach(track => track.stop());
        streamRef.current = null;
        setRecording(false);
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        if (blob.size > 0) {
          if (recordingUrlRef.current) URL.revokeObjectURL(recordingUrlRef.current);
          const url = URL.createObjectURL(blob);
          recordingUrlRef.current = url;
          setRecordingUrl(url);
          setNotice("Gravação temporária criada neste navegador. Reproduza para comparar com a frase de referência.");
        }
        recorderRef.current = null;
      };
      recorder.onerror = () => setError("A gravação parou. Você ainda pode praticar sem gravar.");
      recorder.start();
      setRecording(true);
      setNotice("Gravando somente neste navegador, por até 20 segundos. O áudio não é enviado à Echoa nem a serviços externos.");
      recordingTimerRef.current = window.setTimeout(() => {
        if (recorder.state === "recording") recorder.stop();
      }, 20_000);
    } catch {
      streamRef.current?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      setNotice("O microfone não foi liberado. Você ainda pode praticar em voz alta e registrar a sessão sem gravar.");
    }
  }

  function stopLocalRecording() {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }

  function releaseRecording() {
    if (recordingUrlRef.current) URL.revokeObjectURL(recordingUrlRef.current);
    recordingUrlRef.current = null;
    setRecordingUrl(null);
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
  }

  async function completePractice() {
    if (!attempt || recording) return;
    setBusy(true); setError("");
    try {
      const token = await csrfToken();
      const completion = await fetch(`/api/echoa/attempts/${attempt.attemptId}/complete`, {
        method: "POST", headers: { "X-CSRF-TOKEN": token },
      });
      if (!completion.ok) throw new Error("Não foi possível concluir a prática.");
      releaseRecording();
      setCompleted(true);
      setNotice("Prática registrada. Este exercício não avalia pronúncia nem altera sua proficiência.");
      await loadHistory().catch(() => setNotice("Prática registrada; não foi possível atualizar o histórico agora."));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Falha ao concluir a prática."); }
    finally { setBusy(false); }
  }

  return <main className="lesson-shell"><header className="vocabulary-topbar"><Link className="brand" href="/"><span className="brand-mark"><b>E</b><AudioLines size={20}/></span><span>Echoa</span></Link><Link className="vocabulary-back" href="/licoes"><ArrowLeft size={17}/> Todas as lições</Link></header><div className="lesson-content speaking-content">
    {loading ? <p className="lesson-loading">Carregando speaking…</p> : error && !activity ? <section className="panel lesson-state"><CircleAlert size={23}/><p role="alert">{error}</p>{needsLogin ? <Link className="primary-button" href="/entrar">Entrar</Link> : <button className="primary-button" type="button" onClick={() => window.location.reload()}>Tentar novamente</button>}</section> : activity && <>
      <div className="vocabulary-heading"><span className="title-icon cyan"><Mic size={21}/></span><div><p className="eyebrow">PRÁTICA LOCAL · SEM AVALIAÇÃO AUTOMÁTICA</p><h1>{activity.title}</h1><p>{activity.introduction}</p></div></div>
      <section className="panel speaking-panel"><p className="eyebrow">FRASE DE REFERÊNCIA</p><blockquote>{activity.question}</blockquote>
        <div className={styles.actions}><button className="listening-play" type="button" onClick={playReference}><Volume2 size={17}/> Ouvir referência</button>
          {!attempt ? <button className="primary-button" type="button" onClick={() => void startPractice()} disabled={busy}><Play size={16}/> {busy ? "Iniciando…" : "Começar prática"}</button> : !completed && <>
            {recording ? <button className={styles.stopButton} type="button" onClick={stopLocalRecording}><MicOff size={16}/> Parar gravação</button> : <button className={styles.recordButton} type="button" onClick={() => void startLocalRecording()} disabled={busy}><Mic size={16}/> Gravar para me ouvir</button>}
            <button className="primary-button" type="button" onClick={() => void completePractice()} disabled={busy || recording}><Check size={16}/> {busy ? "Salvando…" : "Registrar prática"}</button>
          </>}
        </div>
        {recordingUrl && <audio className={styles.audio} controls preload="none" src={recordingUrl}>Seu navegador não consegue reproduzir esta gravação local.</audio>}
        <p className={styles.privacy}>A gravação é opcional e só existe temporariamente nesta página. O áudio nunca é enviado, armazenado na conta ou usado para avaliar sua pronúncia. Você também pode praticar sem gravar.</p>
        {completed && <div className="exercise-complete"><Check size={20}/><div><strong>Prática concluída</strong><span>{notice}</span></div></div>}
        {notice && !completed && <p className={styles.notice} role="status">{notice}</p>}
        {error && <p className="exercise-error" role="alert">{error}</p>}
      </section>
      <section className="panel speaking-history"><div className="panel-title"><span className="title-icon cyan"><Check size={19}/></span><h2>Histórico de prática</h2></div>{history.length === 0 ? <p className={styles.empty}>As práticas concluídas aparecerão aqui. Este histórico registra participação, não uma nota de pronúncia.</p> : <ul>{history.map(item => <li key={item.id}><span>Frase de repetição</span><time dateTime={item.completedAt}>{new Date(item.completedAt).toLocaleString("pt-BR", { dateStyle: "medium", timeStyle: "short" })}</time></li>)}</ul>}</section>
    </>}
  </div></main>;
}
