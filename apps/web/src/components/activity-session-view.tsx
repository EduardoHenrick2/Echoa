"use client";

import Link from "next/link";
import { EchoaBrand } from "@/components/echoa-brand";
import { PixelBadge, PixelButton, PixelPanel, PixelSectionHeader } from "@/components/pixel-ui";
import type { LessonActivity } from "@/lib/lesson-activity";
import { type FormEvent, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Headphones, Volume2 } from "lucide-react";
import { useUiText } from "@/lib/ui-language-provider";
import type { UiDictionary } from "@/lib/ui-language";
import styles from "./activity-session-view.module.css";

type Attempt = { attemptId: string; status: "InProgress" | "Completed"; score: number | null; replayed?: boolean };

const EN: UiDictionary = {
  "Não foi possível validar a sessão.": "Could not validate your session.", "A síntese de voz não está disponível neste navegador.": "Speech synthesis is unavailable in this browser.",
  "Entre na sua conta para iniciar a tentativa.": "Sign in to start this attempt.", "Esta atividade já está em outra tentativa ou ainda não foi liberada.": "This activity is already in another attempt or has not been unlocked yet.",
  "Não foi possível iniciar a tentativa.": "Could not start the attempt.", "Erro ao iniciar a tentativa.": "Error starting the attempt.", "Não foi possível registrar a resposta.": "Could not record your answer.",
  "Erro ao enviar a resposta.": "Error submitting your answer.", "Não foi possível finalizar a tentativa.": "Could not complete the attempt.", "Erro ao finalizar a tentativa.": "Error completing the attempt.",
  "Voltar ao início": "Back to home", "Todas as lições": "All lessons", "NÍVEL": "LEVEL", "ATIVIDADE ORIGINAL": "ORIGINAL ACTIVITY", "Ouça no seu ritmo": "Listen at your own pace",
  "Reproduza o diálogo quantas vezes precisar.": "Play the dialogue as many times as you need.", "Reproduzir novamente": "Play again", "Ouvir diálogo": "Listen to dialogue", "Velocidade": "Speed",
  "Lenta": "Slow", "Natural": "Natural", "Normal": "Normal", "Voz em inglês disponibilizada pelo navegador/dispositivo. Diálogo original; o microfone não é usado e nenhum áudio seu é enviado.": "English speech is provided by your browser/device. This is an original dialogue; your microphone is not used and none of your audio is sent.",
  "SUA MISSÃO": "YOUR MISSION", "Quando estiver pronto, inicie uma tentativa para registrar esta prática no seu histórico.": "When you are ready, start an attempt to record this practice in your history.", "Iniciando…": "Starting…", "Iniciar tentativa": "Start attempt",
  "Tentativa concluída": "Attempt complete", "Resultado registrado como evidência. A estimativa de proficiência não muda automaticamente.": "The result was recorded as evidence. Your proficiency estimate does not change automatically.",
  "Voltar ao plano de hoje": "Back to today's plan", "Finalizar lição": "Finish lesson", "Sua resposta": "Your answer", "Verificando…": "Checking…", "Verificar resposta": "Check answer",
  "Cada tentativa é salva como evidência de aprendizagem. XP e conclusão não representam, por si só, domínio do conteúdo.": "Each attempt is saved as learning evidence. XP and completion alone do not represent mastery of the material.",
  "Vocabulário": "Vocabulary", "Fala": "Speaking", "Compreensão oral": "Listening", "Escrita": "Writing", "Gramática": "Grammar", "Leitura": "Reading",
  "Listening: a library announcement": "Listening: a library announcement", "Listen for the time and the area affected by a temporary closure.": "Listen for the time and the area affected by a temporary closure.",
  "Which room will close at six?": "Which room will close at six?", "Correct. The north reading room closes at six for maintenance.": "Correct. The north reading room closes at six for maintenance.",
  "Listen for the room named just before the announcement says it will close at six.": "Listen for the room named just before the announcement says it will close at six.",
};

async function getCsrf() {
  const response = await fetch("/api/echoa/auth/csrf", { cache: "no-store" });
  if (!response.ok) throw new Error("Não foi possível validar a sessão.");
  return (await response.json() as { requestToken: string }).requestToken;
}

export default function ActivitySessionView({ activity, planItemId }: { activity: LessonActivity; planItemId: string | null }) {
  const t = useUiText(EN);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [correct, setCorrect] = useState<boolean | null>(null);
  const [complete, setComplete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(0.85);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  function playAudio() {
    if (!activity.audioText) return;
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
      const response = await fetch(`/api/echoa/activities/${activity.code}/attempts`, {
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

  return <main className={`app-shell ${styles.shell}`}>
    <header className={styles.topbar}>
      <EchoaBrand href="/" className={styles.brand} />
      <PixelButton href="/licoes" variant="secondary"><ArrowLeft size={16} /> {t("Todas as lições")}</PixelButton>
    </header>
    <div className={styles.content}>
      <PixelSectionHeader headingLevel="h1" eyebrow={`${t(({ Vocabulary: "Vocabulário", Speaking: "Fala", Listening: "Compreensão oral", Writing: "Escrita", Grammar: "Gramática", Reading: "Leitura" } as Record<string, string>)[activity.skill] ?? activity.skill).toUpperCase()} · ${t("NÍVEL")} ${activity.difficulty}`}
        title={t(activity.title)} description={t(activity.introduction)} icon={<Headphones size={22} />}
        action={<PixelBadge tone="cyan">{t("ATIVIDADE ORIGINAL")}</PixelBadge>} />
      <PixelPanel className={styles.exercise}>
        {activity.audioText && <div className={styles.audioPanel}>
          <div className={styles.audioIntro}><Volume2 size={18} aria-hidden="true" /><div><strong>{t("Ouça no seu ritmo")}</strong><span>{t("Reproduza o diálogo quantas vezes precisar.")}</span></div></div>
          <div className={styles.audioControls}>
            <PixelButton type="button" variant="secondary" onClick={playAudio}>
              <Volume2 size={16} />{speaking ? t("Reproduzir novamente") : t("Ouvir diálogo")}
            </PixelButton>
            <label className={styles.speedLabel} htmlFor="playback-speed">{t("Velocidade")}</label>
            <select id="playback-speed" className={styles.speed} value={playbackRate} onChange={event => setPlaybackRate(Number(event.target.value))}>
              <option value={0.7}>{t("Lenta")}</option><option value={0.85}>{t("Natural")}</option><option value={1}>{t("Normal")}</option>
            </select>
          </div>
          <p className={styles.privacyNote}>{t("Voz em inglês disponibilizada pelo navegador/dispositivo. Diálogo original; o microfone não é usado e nenhum áudio seu é enviado.")}</p>
        </div>}

        <div className={styles.question}>
          <span className={styles.stepLabel}>{t("SUA MISSÃO")}</span>
          <h2>{t(activity.question)}</h2>
        </div>

        {!attempt ? <div className={styles.startState}>
          <p>{t("Quando estiver pronto, inicie uma tentativa para registrar esta prática no seu histórico.")}</p>
          <PixelButton type="button" onClick={() => void startAttempt()} disabled={busy}>
            {busy ? t("Iniciando…") : t("Iniciar tentativa")} <ArrowRight size={16} />
          </PixelButton>
        </div> : complete ? <div className={styles.completeState} role="status">
          <span className={styles.completeIcon}><Check size={20} /></span>
          <div><strong>{t("Tentativa concluída")}</strong><p>{t("Resultado registrado como evidência. A estimativa de proficiência não muda automaticamente.")}</p>
            {planItemId && <Link className={styles.planLink} href="/" prefetch={false}>{t("Voltar ao plano de hoje")} <ArrowRight size={15} /></Link>}
          </div>
        </div> : feedback ? <div className={styles.feedbackState}>
          <p className={`${styles.feedback} ${correct ? styles.correct : styles.incorrect}`} role="status">{feedback}</p>
          <PixelButton type="button" onClick={() => void completeAttempt()} disabled={busy}>{t("Finalizar lição")} <Check size={16} /></PixelButton>
        </div> : <form className={styles.answerForm} onSubmit={submitAnswer}>
          <label htmlFor="activity-answer">{t("Sua resposta")}</label>
          <input id="activity-answer" value={answer} onChange={event => setAnswer(event.target.value)} maxLength={500} autoComplete="off" required />
          <PixelButton type="submit" disabled={busy || !answer.trim()}>{busy ? t("Verificando…") : t("Verificar resposta")} <ArrowRight size={16} /></PixelButton>
        </form>}
        {error && <p className={styles.error} role="alert">{t(error)}</p>}
      </PixelPanel>
      <p className={styles.footerNote}>{t("Cada tentativa é salva como evidência de aprendizagem. XP e conclusão não representam, por si só, domínio do conteúdo.")}</p>
    </div>
  </main>;
}
