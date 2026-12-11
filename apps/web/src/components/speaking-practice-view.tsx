"use client";

import Link from "next/link";
import { EchoaBrand } from "@/components/echoa-brand";
import type { LessonActivity } from "@/lib/lesson-activity";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Mic, MicOff, Play, Volume2 } from "lucide-react";
import styles from "./speaking-practice.module.css";

type Attempt = { attemptId: string; status: "InProgress" | "Completed" };
type HistoryItem = { id: string; title: string | null; completedAt: string };
type CaptureState = "idle" | "requesting" | "recording" | "stopping";
const recordedDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeStyle: "short" });

async function csrfToken() {
  const response = await fetch("/api/echoa/auth/csrf", { cache: "no-store" });
  if (!response.ok) throw new Error("Não foi possível validar sua sessão.");
  return (await response.json() as { requestToken: string }).requestToken;
}

async function getHistory(signal?: AbortSignal): Promise<HistoryItem[]> {
  const response = await fetch("/api/echoa/speaking/history", { cache: "no-store", signal });
  if (!response.ok) throw new Error("Não foi possível carregar seu histórico.");
  return await response.json() as HistoryItem[];
}

export default function SpeakingPracticeView({ activity, planItemId }: { activity: LessonActivity; planItemId: string | null }) {
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [history, setHistory] = useState<HistoryItem[] | null>(null);
  const [historyError, setHistoryError] = useState(false);
  const [capture, setCapture] = useState<CaptureState>("idle");
  const [recordingUrl, setRecordingUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const completed = attempt?.status === "Completed";
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recordingUrlRef = useRef<string | null>(null);
  const recordingTimerRef = useRef<number | null>(null);
  const historyRequestRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    const controller = new AbortController();
    historyRequestRef.current = controller;
    mountedRef.current = true;
    void getHistory(controller.signal).then(sessions => {
      if (!controller.signal.aborted) setHistory(sessions);
    }).catch(() => {
      if (!controller.signal.aborted) setHistoryError(true);
    });
    return () => {
      historyRequestRef.current?.abort();
      mountedRef.current = false;
      window.speechSynthesis?.cancel();
      if (recordingTimerRef.current !== null) window.clearTimeout(recordingTimerRef.current);
      const recorder = recorderRef.current;
      if (recorder) {
        recorder.onstop = null;
        recorder.ondataavailable = null;
        recorder.onerror = null;
        if (recorder.state !== "inactive") recorder.stop();
      }
      streamRef.current?.getTracks().forEach(track => track.stop());
      if (recordingUrlRef.current) URL.revokeObjectURL(recordingUrlRef.current);
    };
  }, []);

  function playReference() {
    if (!activity.audioText || capture !== "idle") return;
    if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") { setError("A voz de referência não está disponível neste navegador."); return; }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(activity.audioText);
    utterance.lang = "en-US";
    utterance.rate = 0.85;
    utterance.onerror = () => setError("A voz de referência não conseguiu reproduzir a frase. Você ainda pode praticar lendo a frase.");
    window.speechSynthesis.speak(utterance);
    setError("");
  }

  async function startPractice() {
    setBusy(true); setError("");
    try {
      const token = await csrfToken();
      const response = await fetch(`/api/echoa/activities/${activity.code}/attempts`, {
        method: "POST", headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": token,
          "Idempotency-Key": planItemId ? `plan-${planItemId}` : crypto.randomUUID() },
        body: JSON.stringify({ dailyPlanItemId: planItemId }),
      });
      if (response.status === 401) throw new Error("Entre na sua conta para começar a prática.");
      if (!response.ok) throw new Error(response.status === 409 ? "Esta prática do plano ainda não está disponível." : "Não foi possível iniciar a prática.");
      setAttempt(await response.json() as Attempt);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Falha ao iniciar a prática."); }
    finally { setBusy(false); }
  }

  async function startLocalRecording() {
    if (capture !== "idle" || completed || busy) return;
    setError(""); setNotice("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setNotice("Este navegador não oferece gravação local. Você ainda pode praticar em voz alta e registrar a sessão sem gravar.");
      return;
    }
    window.speechSynthesis?.cancel();
    setCapture("requesting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mountedRef.current) { stream.getTracks().forEach(track => track.stop()); return; }
      streamRef.current = stream;
      const chunks: Blob[] = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      function finishCapture() {
        if (recorderRef.current !== recorder) return false;
        if (recordingTimerRef.current !== null) window.clearTimeout(recordingTimerRef.current);
        recordingTimerRef.current = null;
        stream.getTracks().forEach(track => track.stop());
        streamRef.current = null;
        recorderRef.current = null;
        setCapture("idle");
        return true;
      }
      recorder.ondataavailable = event => { if (event.data.size > 0) chunks.push(event.data); };
      recorder.onstop = () => {
        if (!finishCapture()) return;
        const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
        chunks.length = 0;
        if (blob.size > 0) {
          if (recordingUrlRef.current) URL.revokeObjectURL(recordingUrlRef.current);
          const url = URL.createObjectURL(blob);
          recordingUrlRef.current = url;
          setRecordingUrl(url);
          setNotice("Gravação temporária criada neste navegador. Reproduza para comparar com a frase de referência.");
        }
      };
      recorder.onerror = () => {
        if (finishCapture()) setError("A gravação parou. Você ainda pode praticar sem gravar.");
      };
      recorder.start();
      setCapture("recording");
      setNotice("Gravando somente neste navegador, por até 20 segundos. O áudio não é enviado à Echoa nem a serviços externos.");
      recordingTimerRef.current = window.setTimeout(() => {
        if (recorder.state === "recording") {
          setCapture("stopping");
          recorder.stop();
        }
      }, 20_000);
    } catch {
      streamRef.current?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      recorderRef.current = null;
      if (!mountedRef.current) return;
      setCapture("idle");
      setNotice("O microfone não foi liberado. Você ainda pode praticar em voz alta e registrar a sessão sem gravar.");
    }
  }

  function stopLocalRecording() {
    if (recorderRef.current?.state === "recording") {
      setCapture("stopping");
      recorderRef.current.stop();
    }
  }

  function releaseRecording() {
    if (recordingUrlRef.current) URL.revokeObjectURL(recordingUrlRef.current);
    recordingUrlRef.current = null;
    setRecordingUrl(null);
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
  }

  async function completePractice() {
    if (!attempt || capture !== "idle" || completed) return;
    setBusy(true); setError("");
    try {
      const token = await csrfToken();
      const completion = await fetch(`/api/echoa/attempts/${attempt.attemptId}/complete`, {
        method: "POST", headers: { "X-CSRF-TOKEN": token },
      });
      if (!completion.ok) throw new Error("Não foi possível concluir a prática.");
      if (!mountedRef.current) return;
      releaseRecording();
      setAttempt({ ...attempt, status: "Completed" });
      setNotice("");
      historyRequestRef.current?.abort();
      const controller = new AbortController();
      historyRequestRef.current = controller;
      try {
        const sessions = await getHistory(controller.signal);
        if (mountedRef.current) { setHistory(sessions); setHistoryError(false); }
      } catch {
        if (mountedRef.current) setHistoryError(true);
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Falha ao concluir a prática."); }
    finally { setBusy(false); }
  }

  return (
    <main className="lesson-shell">
      <header className="vocabulary-topbar">
        <EchoaBrand href="/" />
        <Link className="vocabulary-back" href="/licoes"><ArrowLeft size={17} aria-hidden="true" /> Todas as lições</Link>
      </header>
      <div className="lesson-content speaking-content">
        <div className="vocabulary-heading">
          <span className="title-icon cyan"><Mic size={21} aria-hidden="true" /></span>
          <div><p className="eyebrow">PRÁTICA DE FALA</p><h1>{activity.title}</h1><p>{activity.introduction}</p></div>
        </div>
        <section className="panel speaking-panel" aria-label="Prática de repetição">
          <p className="eyebrow">FRASE DE REFERÊNCIA</p>
          <blockquote lang="en">{activity.question}</blockquote>
          <div className={styles.actions}>
            {activity.audioText && <button className="listening-play" type="button" onClick={playReference} disabled={capture !== "idle"}>
              <Volume2 size={17} aria-hidden="true" /> Ouvir referência
            </button>}
            {!attempt ? (
              <button className="primary-button" type="button" onClick={() => void startPractice()} disabled={busy}>
                <Play size={16} aria-hidden="true" /> {busy ? "Iniciando…" : "Começar prática"}
              </button>
            ) : !completed && (
              <>
                {capture === "recording" || capture === "stopping" ? (
                  <button className={styles.stopButton} type="button" onClick={stopLocalRecording} disabled={capture === "stopping"}>
                    <MicOff size={16} aria-hidden="true" /> {capture === "stopping" ? "Encerrando gravação…" : "Parar gravação"}
                  </button>
                ) : (
                  <button className={styles.recordButton} type="button" onClick={() => void startLocalRecording()} disabled={busy || capture !== "idle"}>
                    <Mic size={16} aria-hidden="true" /> {capture === "requesting" ? "Aguardando microfone…" : "Gravar para me ouvir"}
                  </button>
                )}
                <button className="primary-button" type="button" onClick={() => void completePractice()} disabled={busy || capture !== "idle"}>
                  <Check size={16} aria-hidden="true" /> {busy ? "Salvando…" : "Registrar prática"}
                </button>
              </>
            )}
          </div>
          {recordingUrl && <audio className={styles.audio} aria-label="Minha gravação temporária" controls preload="none" src={recordingUrl}>Seu navegador não consegue reproduzir esta gravação local.</audio>}
          <p className={styles.privacy}>Você pode praticar em voz alta sem gravar. A gravação opcional fica temporariamente nesta página.</p>
          {completed && (
            <div className="exercise-complete">
              <Check size={20} aria-hidden="true" />
              <div>
                <strong>Prática concluída</strong>
                <span>Sua participação foi registrada sem pontuação de pronúncia.</span>
                {planItemId && <Link className="primary-button" href="/" prefetch={false}>Voltar ao plano de hoje <ArrowRight size={16} aria-hidden="true" /></Link>}
              </div>
            </div>
          )}
          {notice && !completed && <p className={styles.notice} role="status">{notice}</p>}
          {error && <p className="exercise-error" role="alert">{error}</p>}
        </section>
        <section className="panel speaking-history">
          <div className="panel-title"><span className="title-icon cyan"><Check size={19} aria-hidden="true" /></span><h2>Histórico de prática</h2></div>
          {historyError ? <p className={styles.empty} role="status">Não foi possível atualizar seu histórico agora.</p>
            : history === null ? <p className={styles.empty} role="status">Carregando histórico…</p>
            : history.length === 0 ? <p className={styles.empty}>As práticas concluídas aparecerão aqui.</p>
            : (
              <ul>{history.map(item => (
                <li key={item.id}>
                  <span>{item.title ?? "Prática de fala"}</span>
                  <time dateTime={item.completedAt}>{recordedDate.format(new Date(item.completedAt))}</time>
                </li>
              ))}</ul>
            )}
        </section>
      </div>
    </main>
  );
}
