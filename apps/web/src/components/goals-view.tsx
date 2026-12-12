"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CalendarDays, Check, Clock3, Target } from "lucide-react";
import { EchoaBrand } from "@/components/echoa-brand";
import { PixelBadge, PixelButton, PixelPanel, PixelProgress, PixelSectionHeader } from "@/components/pixel-ui";
import { useUiLanguage, useUiText } from "@/lib/ui-language-provider";
import type { UiDictionary } from "@/lib/ui-language";
import styles from "./goals-view.module.css";

type Goals = {
  weekStartsAt: string;
  dailyMinutesTarget: number | null;
  weeklyActiveDaysTarget: number | null;
  dailyMinutesCompleted: number;
  weeklyActiveDaysCompleted: number;
  activeDays: string[];
};

type SavedGoals = Pick<Goals, "dailyMinutesTarget" | "weeklyActiveDaysTarget">;

async function getCsrfToken() {
  const response = await fetch("/api/echoa/auth/csrf", { cache: "no-store" });
  if (!response.ok) throw new Error("Não foi possível validar sua sessão.");
  return (await response.json() as { requestToken: string }).requestToken;
}

const english: UiDictionary = {
  "Não foi possível validar sua sessão.": "We couldn't validate your session.", "Entre na sua conta para ver suas metas.": "Sign in to view your goals.",
  "Não foi possível carregar suas metas.": "We couldn't load your goals.", "Falha ao carregar metas.": "Something went wrong while loading goals.", "Entre na sua conta para salvar sua meta.": "Sign in to save your goal.",
  "Não foi possível salvar. Tente novamente.": "We couldn't save your goals. Try again.", "Falha ao salvar metas.": "Something went wrong while saving your goals.", "Suas metas foram salvas.": "Your goals have been saved.",
  "Início": "Home", "RITMO DE APRENDIZAGEM": "LEARNING PACE", "Metas de aprendizagem": "Learning goals", "Escolha um ritmo que funcione para você. Você pode mudar quando quiser.": "Choose a pace that works for you. You can change it anytime.",
  "AJUSTÁVEIS": "FLEXIBLE", "Metas ajudam a criar consistência; não alteram sua estimativa de fluência.": "Goals help build consistency; they do not change your fluency estimate.", "Entrar": "Sign in", "Tentar novamente": "Try again", "Carregando suas metas…": "Loading your goals…",
  "Sua meta semanal": "Your weekly goal", "DEFINA SEU RITMO": "SET YOUR PACE", "Metas pequenas e regulares ajudam a manter o hábito.": "Small, regular goals help you build a habit.",
  "Minutos de estudo por dia": "Study minutes per day", "minutos": "minutes", "Dias ativos por semana": "Active days per week", "dia": "day", "dias": "days",
  "Salvando…": "Saving…", "Salvar metas": "Save goals", "Hoje": "Today", "TEMPO DE ESTUDO": "STUDY TIME", "Esta semana": "This week", "DIAS COM ATIVIDADE": "ACTIVE DAYS",
  "Minutos estudados hoje": "Minutes studied today", "{done} de {target} minutos": "{done} of {target} minutes", "Tempo aproximado com base nas atividades concluídas.": "Approximate time based on completed activities.",
  "Salve uma meta diária acima para acompanhar o progresso aqui.": "Save a daily goal above to track your progress here.", "Dias ativos nesta semana": "Active days this week", "{done} de {target} dias": "{done} of {target} days",
  "Conta os dias com atividade concluída ou revisão de vocabulário.": "Counts days with a completed activity or vocabulary review.", "Salve uma meta de dias ativos acima para acompanhar o progresso aqui.": "Save an active-day goal above to track your progress here.",
  "Semana iniciada em {date} (UTC)": "Week starting {date} (UTC)", "O resumo usa datas UTC. Dias ativos registrados nesta semana: {count}. As metas são pessoais e não alteram sua avaliação de fluência.": "This summary uses UTC dates. Active days recorded this week: {count}. Goals are personal and do not change your fluency assessment.",
  "Progresso das metas desta semana": "Progress toward this week's goals",
};

function formatDate(value: string, language: string) {
  return new Intl.DateTimeFormat(language, { day: "2-digit", month: "short", timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`));
}

export default function GoalsView() {
  const { language } = useUiLanguage();
  const t = useUiText(english);
  const [goals, setGoals] = useState<Goals | null>(null);
  const [minutes, setMinutes] = useState(30);
  const [days, setDays] = useState(4);
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [saveNeedsLogin, setSaveNeedsLogin] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);

  const load = useCallback(async () => {
    setBusy(true);
    setError("");
    setNeedsLogin(false);
    try {
      const response = await fetch("/api/echoa/goals", { cache: "no-store" });
      if (response.status === 401) {
        setNeedsLogin(true);
        throw new Error("Entre na sua conta para ver suas metas.");
      }
      if (!response.ok) throw new Error("Não foi possível carregar suas metas.");
      const data = await response.json() as Goals;
      setGoals(data);
      if (data.dailyMinutesTarget) setMinutes(data.dailyMinutesTarget);
      if (data.weeklyActiveDaysTarget) setDays(data.weeklyActiveDaysTarget);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Falha ao carregar metas.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load, loadAttempt]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    setSaveNeedsLogin(false);
    try {
      const token = await getCsrfToken();
      const response = await fetch("/api/echoa/goals", {
        method: "PUT",
        headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": token },
        body: JSON.stringify({ dailyMinutesTarget: minutes, weeklyActiveDaysTarget: days }),
      });
      if (response.status === 401) {
        setSaveNeedsLogin(true);
        throw new Error("Entre na sua conta para salvar sua meta.");
      }
      if (!response.ok) throw new Error("Não foi possível salvar. Tente novamente.");
      const saved = await response.json() as SavedGoals;
      setGoals(current => current ? { ...current, ...saved } : current);
      setMessage("Suas metas foram salvas.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Falha ao salvar metas.");
    } finally {
      setSaving(false);
    }
  }

  const minuteProgress = goals?.dailyMinutesTarget
    ? Math.min(100, Math.round(goals.dailyMinutesCompleted / goals.dailyMinutesTarget * 100)) : 0;
  const dayProgress = goals?.weeklyActiveDaysTarget
    ? Math.min(100, Math.round(goals.weeklyActiveDaysCompleted / goals.weeklyActiveDaysTarget * 100)) : 0;

  return <main className={`app-shell ${styles.shell}`}>
    <header className={styles.topbar}>
      <EchoaBrand href="/" />
      <PixelButton href="/" variant="secondary"><ArrowLeft size={16} /> {t("Início")}</PixelButton>
    </header>
    <div className={styles.content}>
      <PixelPanel className={styles.intro}>
        <PixelSectionHeader headingLevel="h1" eyebrow={t("RITMO DE APRENDIZAGEM")} title={t("Metas de aprendizagem")}
          description={t("Escolha um ritmo que funcione para você. Você pode mudar quando quiser.")}
          icon={<Target />} action={<PixelBadge tone="cyan">{t("AJUSTÁVEIS")}</PixelBadge>} />
        <p className={styles.integrityNote}>{t("Metas ajudam a criar consistência; não alteram sua estimativa de fluência.")}</p>
      </PixelPanel>

      {error && !goals ? <PixelPanel className={`goals-load-error ${styles.errorPanel}`}>
        <p role="alert">{t(error)}</p>
        {needsLogin
          ? <PixelButton href="/entrar">{t("Entrar")} <ArrowRight size={16} /></PixelButton>
          : <PixelButton type="button" onClick={() => { setLoadAttempt(attempt => attempt + 1); }}>{t("Tentar novamente")} <ArrowRight size={16} /></PixelButton>}
      </PixelPanel> : busy && !goals
        ? <p className={styles.loading} role="status"><span aria-hidden="true" />{t("Carregando suas metas…")}</p>
        : <>
          <PixelPanel className={styles.goalFormPanel}>
            <PixelSectionHeader title={t("Sua meta semanal")} eyebrow={t("DEFINA SEU RITMO")} icon={<Target />}
              description={t("Metas pequenas e regulares ajudam a manter o hábito.")} />
            <form className={styles.goalForm} onSubmit={save}>
              <label htmlFor="goal-minutes">{t("Minutos de estudo por dia")}
                <select id="goal-minutes" value={minutes} onChange={event => setMinutes(Number(event.target.value))}>
                  {Array.from({ length: 48 }, (_, index) => (index + 1) * 5).map(value => <option key={value} value={value}>{value} {t("minutos")}</option>)}
                </select>
              </label>
              <label htmlFor="goal-days">{t("Dias ativos por semana")}
                <select id="goal-days" value={days} onChange={event => setDays(Number(event.target.value))}>
                  {Array.from({ length: 7 }, (_, index) => index + 1).map(value => <option key={value} value={value}>{value} {t(value === 1 ? "dia" : "dias")}</option>)}
                </select>
              </label>
              <div className={styles.formActions}>
                <PixelButton type="submit" disabled={saving}>{saving ? t("Salvando…") : t("Salvar metas")} <Check size={16} /></PixelButton>
                {message && <p className={styles.success} role="status"><Check size={15} />{message}</p>}
                {error && <p className={styles.formError} role="alert">{t(error)}{saveNeedsLogin && <> <Link href="/entrar">{t("Entrar")}</Link></>}</p>}
              </div>
            </form>
          </PixelPanel>

          <section className={styles.progressSection} aria-label={t("Progresso das metas desta semana")}>
            <PixelPanel as="article" className={styles.progressCard}>
              <PixelSectionHeader title={t("Hoje")} eyebrow={t("TEMPO DE ESTUDO")} icon={<Clock3 />} />
              {goals?.dailyMinutesTarget ? <>
                <p className={styles.goalNumber}>{goals.dailyMinutesCompleted}<span> / {goals.dailyMinutesTarget} min</span></p>
                <PixelProgress value={minuteProgress} label={t("Minutos estudados hoje")} valueText={t("{done} de {target} minutos", { done: goals.dailyMinutesCompleted, target: goals.dailyMinutesTarget })} />
                <p className={styles.cardNote}>{t("Tempo aproximado com base nas atividades concluídas.")}</p>
              </> : <p className={styles.cardNote}>{t("Salve uma meta diária acima para acompanhar o progresso aqui.")}</p>}
            </PixelPanel>
            <PixelPanel as="article" className={styles.progressCard}>
              <PixelSectionHeader title={t("Esta semana")} eyebrow={t("DIAS COM ATIVIDADE")} icon={<CalendarDays />} />
              {goals?.weeklyActiveDaysTarget ? <>
                <p className={styles.goalNumber}>{goals.weeklyActiveDaysCompleted}<span> / {goals.weeklyActiveDaysTarget} {t("dias")}</span></p>
                <PixelProgress value={dayProgress} label={t("Dias ativos nesta semana")} valueText={t("{done} de {target} dias", { done: goals.weeklyActiveDaysCompleted, target: goals.weeklyActiveDaysTarget })} />
                <p className={styles.cardNote}>{t("Conta os dias com atividade concluída ou revisão de vocabulário.")}</p>
              </> : <p className={styles.cardNote}>{t("Salve uma meta de dias ativos acima para acompanhar o progresso aqui.")}</p>}
              {goals && <p className={styles.weekLabel}>{t("Semana iniciada em {date} (UTC)", { date: formatDate(goals.weekStartsAt, language) })}</p>}
            </PixelPanel>
          </section>
          <p className={styles.footnote}>{t("O resumo usa datas UTC. Dias ativos registrados nesta semana: {count}. As metas são pessoais e não alteram sua avaliação de fluência.", { count: goals?.activeDays.length ?? 0 })}</p>
        </>}
    </div>
  </main>;
}
