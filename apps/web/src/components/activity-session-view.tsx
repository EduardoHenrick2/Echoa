"use client";

import Link from "next/link";
import { EchoaBrand } from "@/components/echoa-brand";
import { type FormEvent, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, CircleAlert, Volume2 } from "lucide-react";

type Activity = { code: string; version: string; skill: string; difficulty: number; title: string; introduction: string; question: string; audioText?: string | null };
type Attempt = { attemptId: string; status: "InProgress" | "Completed"; score: number | null; replayed?: boolean };

async function getCsrf() {
  const response = await fetch("/api/echoa/auth/csrf", { cache: "no-store" });
  if (!response.ok) throw new Error("Não foi possível validar a sessão.");
  return (await response.json() as { requestToken: string }).requestToken;
}

export default function ActivitySessionView({ activityCode, planItemId }: { activityCode: string; planItemId: string | null }) {
  const [activity, setActivity] = useState<Activity | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [correct, setCorrect] = useState<boolean | null>(null);
  const [complete, setComplete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(0.85);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      void fetch(`/api/echoa/activities/${activityCode}`, { cache: "no-store" }).then(async response => {
        if (response.status === 401) throw new Error("Entre na sua conta para começar a lição.");
        if (!response.ok) throw new Error("Esta lição não está disponível.");
        if (active) setActivity(await response.json() as Activity);
      }).catch(cause => { if (active) setError(cause instanceof Error ? cause.message : "Erro ao abrir a lição."); })
        .finally(() => { if (active) setLoading(false); });
    }, 0);
    return () => { active = false; window.clearTimeout(timer); window.speechSynthesis?.cancel(); };
  }, [activityCode]);

  function playAudio() {
    if (!activity?.audioText) return;
    if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
      setError("A síntese de voz não está disponível neste navegador.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(activity.audioText);
    utterance.lang = "en-US";
    utterance.rate = playbackRate;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  async function startAttempt() {
    setBusy(true); setError(null);
    try {
      const requestToken = await getCsrf();
      const idempotencyKey = planItemId ? `plan-${planItemId}` : crypto.randomUUID();
      const response = await fetch(`/api/echoa/activities/${activityCode}/attempts`, {
        method: "POST", headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": requestToken, "Idempotency-Key": idempotencyKey },
        body: JSON.stringify({ dailyPlanItemId: planItemId }),
      });
      if (response.status === 401) throw new Error("Entre na sua conta para iniciar a tentativa.");
      if (!response.ok) throw new Error(response.status === 409 ? "Esta atividade já está em outra tentativa ou ainda não foi liberada." : "Não foi possível iniciar a tentativa.");
      const result = await response.json() as Attempt;
      setAttempt(result);
      if (result.status === "Completed") { setComplete(true); setCorrect(result.score === 1); }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Erro ao iniciar a tentativa."); }
    finally { setBusy(false); }
  }

  async function submitAnswer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!attempt || !answer.trim()) return;
    setBusy(true); setError(null);
    try {
      const requestToken = await getCsrf();
      const response = await fetch(`/api/echoa/attempts/${attempt.attemptId}/answer`, {
        method: "PUT", headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": requestToken },
        body: JSON.stringify({ answer }),
      });
      if (!response.ok) throw new Error("Não foi possível registrar a resposta.");
      const result = await response.json() as { isCorrect: boolean; feedback: string };
      setCorrect(result.isCorrect); setFeedback(result.feedback);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Erro ao enviar a resposta."); }
    finally { setBusy(false); }
  }

  async function completeAttempt() {
    if (!attempt) return;
    setBusy(true); setError(null);
    try {
      const requestToken = await getCsrf();
      const response = await fetch(`/api/echoa/attempts/${attempt.attemptId}/complete`, {
        method: "POST", headers: { "X-CSRF-TOKEN": requestToken },
      });
      if (!response.ok) throw new Error("Não foi possível finalizar a tentativa.");
      const result = await response.json() as { score: number };
      setComplete(true); setAttempt(current => current ? { ...current, status: "Completed", score: result.score } : current);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Erro ao finalizar a tentativa."); }
    finally { setBusy(false); }
  }

  return <main className="lesson-shell"><header className="vocabulary-topbar"><EchoaBrand href="/" /><Link className="vocabulary-back" href="/licoes"><ArrowLeft size={17}/> Todas as lições</Link></header><div className="lesson-content lesson-session">{loading ? <p className="lesson-loading">Abrindo lição...</p> : error && !activity ? <section className="panel lesson-state"><CircleAlert size={23}/><p>{error}</p><Link className="primary-button" href="/entrar">Entrar <ArrowRight size={16}/></Link></section> : activity && <><div className="vocabulary-heading"><span className="title-icon cyan"><Check size={21}/></span><div><p className="eyebrow">{activity.skill.toUpperCase()} · NÍVEL {activity.difficulty}</p><h1>{activity.title}</h1><p>{activity.introduction}</p></div></div><section className="panel exercise-panel">{activity.audioText && <div className="listening-player"><button type="button" className="listening-play" onClick={playAudio} aria-label={speaking ? "Reproduzir áudio novamente" : "Reproduzir diálogo em inglês"}><Volume2 size={18}/>{speaking ? "Reproduzir novamente" : "Ouvir diálogo"}</button><label>Velocidade<select value={playbackRate} onChange={event => setPlaybackRate(Number(event.target.value))}><option value={0.7}>Lenta</option><option value={0.85}>Natural</option><option value={1}>Normal</option></select></label><p className="listening-note" role="status">Voz em inglês disponibilizada pelo navegador/dispositivo. Diálogo original; o microfone não é usado e nenhum áudio seu é enviado.</p></div>}<p className="exercise-question">{activity.question}</p>{!attempt ? <button className="primary-button" onClick={() => void startAttempt()} disabled={busy}>Iniciar tentativa <ArrowRight size={16}/></button> : complete ? <div className="exercise-complete"><Check size={22}/><div><strong>Tentativa concluída</strong><span>Resultado registrado como evidência. A estimativa de proficiência não muda automaticamente.</span>{planItemId && <Link className="primary-button" href="/" prefetch={false}>Voltar ao plano de hoje <ArrowRight size={16} /></Link>}</div></div> : feedback ? <><p className={`exercise-feedback ${correct ? "correct" : "incorrect"}`} role="status">{feedback}</p><button className="primary-button" onClick={() => void completeAttempt()} disabled={busy}>Finalizar lição <Check size={16}/></button></> : <form className="exercise-answer" onSubmit={submitAnswer}><label htmlFor="activity-answer">Sua resposta</label><input id="activity-answer" value={answer} onChange={event => setAnswer(event.target.value)} maxLength={500} autoComplete="off" required/><button className="primary-button" disabled={busy || !answer.trim()}>Verificar resposta <ArrowRight size={16}/></button></form>}{error && <p className="exercise-error" role="alert">{error}</p>}</section></>}</div></main>;
}
