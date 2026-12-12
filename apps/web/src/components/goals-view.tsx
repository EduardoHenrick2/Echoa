"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CalendarDays, Check, Clock3, Target } from "lucide-react";
import { EchoaBrand } from "@/components/echoa-brand";
import { PixelBadge, PixelButton, PixelPanel, PixelProgress, PixelSectionHeader } from "@/components/pixel-ui";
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

const dateFormat = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", timeZone: "UTC" });

function formatDate(value: string) {
  return dateFormat.format(new Date(`${value}T00:00:00Z`));
}

export default function GoalsView() {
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
      <PixelButton href="/" variant="secondary"><ArrowLeft size={16} /> Início</PixelButton>
    </header>
    <div className={styles.content}>
      <PixelPanel className={styles.intro}>
        <PixelSectionHeader headingLevel="h1" eyebrow="RITMO DE APRENDIZAGEM" title="Metas de aprendizagem"
          description="Escolha um ritmo que funcione para você. Você pode mudar quando quiser."
          icon={<Target />} action={<PixelBadge tone="cyan">AJUSTÁVEIS</PixelBadge>} />
        <p className={styles.integrityNote}>Metas ajudam a criar consistência; não alteram sua estimativa de fluência.</p>
      </PixelPanel>

      {error && !goals ? <PixelPanel className={`goals-load-error ${styles.errorPanel}`}>
        <p role="alert">{error}</p>
        {needsLogin
          ? <PixelButton href="/entrar">Entrar <ArrowRight size={16} /></PixelButton>
          : <PixelButton type="button" onClick={() => { setLoadAttempt(attempt => attempt + 1); }}>Tentar novamente <ArrowRight size={16} /></PixelButton>}
      </PixelPanel> : busy && !goals
        ? <p className={styles.loading} role="status"><span aria-hidden="true" />Carregando suas metas…</p>
        : <>
          <PixelPanel className={styles.goalFormPanel}>
            <PixelSectionHeader title="Sua meta semanal" eyebrow="DEFINA SEU RITMO" icon={<Target />}
              description="Metas pequenas e regulares ajudam a manter o hábito." />
            <form className={styles.goalForm} onSubmit={save}>
              <label htmlFor="goal-minutes">Minutos de estudo por dia
                <select id="goal-minutes" value={minutes} onChange={event => setMinutes(Number(event.target.value))}>
                  {Array.from({ length: 48 }, (_, index) => (index + 1) * 5).map(value => <option key={value} value={value}>{value} minutos</option>)}
                </select>
              </label>
              <label htmlFor="goal-days">Dias ativos por semana
                <select id="goal-days" value={days} onChange={event => setDays(Number(event.target.value))}>
                  {Array.from({ length: 7 }, (_, index) => index + 1).map(value => <option key={value} value={value}>{value} {value === 1 ? "dia" : "dias"}</option>)}
                </select>
              </label>
              <div className={styles.formActions}>
                <PixelButton type="submit" disabled={saving}>{saving ? "Salvando…" : "Salvar metas"} <Check size={16} /></PixelButton>
                {message && <p className={styles.success} role="status"><Check size={15} />{message}</p>}
                {error && <p className={styles.formError} role="alert">{error}{saveNeedsLogin && <> <Link href="/entrar">Entrar</Link></>}</p>}
              </div>
            </form>
          </PixelPanel>

          <section className={styles.progressSection} aria-label="Progresso das metas desta semana">
            <PixelPanel as="article" className={styles.progressCard}>
              <PixelSectionHeader title="Hoje" eyebrow="TEMPO DE ESTUDO" icon={<Clock3 />} />
              {goals?.dailyMinutesTarget ? <>
                <p className={styles.goalNumber}>{goals.dailyMinutesCompleted}<span> / {goals.dailyMinutesTarget} min</span></p>
                <PixelProgress value={minuteProgress} label="Minutos estudados hoje" valueText={`${goals.dailyMinutesCompleted} de ${goals.dailyMinutesTarget} minutos`} />
                <p className={styles.cardNote}>Tempo aproximado com base nas atividades concluídas.</p>
              </> : <p className={styles.cardNote}>Salve uma meta diária acima para acompanhar o progresso aqui.</p>}
            </PixelPanel>
            <PixelPanel as="article" className={styles.progressCard}>
              <PixelSectionHeader title="Esta semana" eyebrow="DIAS COM ATIVIDADE" icon={<CalendarDays />} />
              {goals?.weeklyActiveDaysTarget ? <>
                <p className={styles.goalNumber}>{goals.weeklyActiveDaysCompleted}<span> / {goals.weeklyActiveDaysTarget} dias</span></p>
                <PixelProgress value={dayProgress} label="Dias ativos nesta semana" valueText={`${goals.weeklyActiveDaysCompleted} de ${goals.weeklyActiveDaysTarget} dias`} />
                <p className={styles.cardNote}>Conta os dias com atividade concluída ou revisão de vocabulário.</p>
              </> : <p className={styles.cardNote}>Salve uma meta de dias ativos acima para acompanhar o progresso aqui.</p>}
              {goals && <p className={styles.weekLabel}>Semana iniciada em {formatDate(goals.weekStartsAt)} (UTC)</p>}
            </PixelPanel>
          </section>
          <p className={styles.footnote}>O resumo usa datas UTC. Dias ativos registrados nesta semana: {goals?.activeDays.length ?? 0}. As metas são pessoais e não alteram sua avaliação de fluência.</p>
        </>}
    </div>
  </main>;
}
