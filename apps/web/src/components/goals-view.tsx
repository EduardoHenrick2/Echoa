"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarDays, Check, Clock3, Target } from "lucide-react";

type Goals = {
  weekStartsAt: string;
  dailyMinutesTarget: number | null;
  weeklyActiveDaysTarget: number | null;
  dailyMinutesCompleted: number;
  weeklyActiveDaysCompleted: number;
  activeDays: string[];
};

async function getCsrfToken() {
  const response = await fetch("/api/echoa/auth/csrf", { cache: "no-store" });
  if (!response.ok) throw new Error("Não foi possível validar sua sessão.");
  return (await response.json() as { requestToken: string }).requestToken;
}

export default function GoalsView() {
  const [goals, setGoals] = useState<Goals | null>(null);
  const [minutes, setMinutes] = useState(30);
  const [days, setDays] = useState(4);
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void fetch("/api/echoa/goals", { cache: "no-store" }).then(async response => {
      if (!response.ok) throw new Error(response.status === 401 ? "Entre na sua conta para ver suas metas." : "Não foi possível carregar suas metas.");
      const data = await response.json() as Goals;
      if (active) {
        setGoals(data);
        if (data.dailyMinutesTarget) setMinutes(data.dailyMinutesTarget);
        if (data.weeklyActiveDaysTarget) setDays(data.weeklyActiveDaysTarget);
      }
    }).catch(reason => { if (active) setError(reason instanceof Error ? reason.message : "Falha ao carregar metas."); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [loadAttempt]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true); setMessage(""); setError("");
    try {
      const token = await getCsrfToken();
      const response = await fetch("/api/echoa/goals", {
        method: "PUT", headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": token },
        body: JSON.stringify({ dailyMinutesTarget: minutes, weeklyActiveDaysTarget: days }),
      });
      if (!response.ok) throw new Error(response.status === 401 ? "Entre na sua conta para salvar sua meta." : "Não foi possível salvar. Tente novamente.");
      setMessage("Suas metas foram salvas.");
      const refreshed = await fetch("/api/echoa/goals", { cache: "no-store" });
      if (refreshed.ok) setGoals(await refreshed.json() as Goals);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Falha ao salvar metas."); }
    finally { setSaving(false); }
  }

  const minuteProgress = goals?.dailyMinutesTarget ? Math.min(100, Math.round((goals.dailyMinutesCompleted / goals.dailyMinutesTarget) * 100)) : 0;
  const dayProgress = goals?.weeklyActiveDaysTarget ? Math.min(100, Math.round((goals.weeklyActiveDaysCompleted / goals.weeklyActiveDaysTarget) * 100)) : 0;

  return <main className="lesson-content goals-content">
    <Link className="profile-back" href="/"><ArrowLeft size={15} /> Voltar ao início</Link>
    <header className="vocabulary-heading"><span className="title-icon cyan"><Target size={21} /></span><div><h1>Metas de aprendizagem</h1><p>Escolha um ritmo que funcione para você. Você pode mudar quando quiser.</p></div></header>
    {busy ? <section className="panel goals-panel" aria-live="polite">Carregando suas metas…</section> : !goals ? <section className="panel goals-panel goals-load-error">
      <p className="profile-error" role="alert">{error || "Não foi possível carregar suas metas."}</p>
      <button className="primary-button" type="button" onClick={() => { setError(""); setBusy(true); setLoadAttempt(attempt => attempt + 1); }}>Tentar novamente</button>
      {error.startsWith("Entre na sua conta") && <Link className="profile-back" href="/entrar">Entrar</Link>}
    </section> : <>
      <section className="panel goals-panel">
        <div className="panel-title"><span className="title-icon cyan"><Target size={19} /></span><h2>Sua meta semanal</h2></div>
        <form className="profile-form goals-form" onSubmit={save}>
          <label htmlFor="goal-minutes">Minutos de estudo por dia
            <select id="goal-minutes" value={minutes} onChange={event => setMinutes(Number(event.target.value))}>{Array.from({ length: 48 }, (_, index) => (index + 1) * 5).map(value => <option key={value} value={value}>{value} minutos</option>)}</select>
          </label>
          <label htmlFor="goal-days">Dias ativos por semana
            <select id="goal-days" value={days} onChange={event => setDays(Number(event.target.value))}>{Array.from({ length: 7 }, (_, index) => index + 1).map(value => <option key={value} value={value}>{value} {value === 1 ? "dia" : "dias"}</option>)}</select>
          </label>
          <button className="primary-button" type="submit" disabled={saving}>{saving ? "Salvando…" : "Salvar metas"}</button>
          {message && <p className="goals-success" role="status"><Check size={15} />{message}</p>}
          {error && <p className="profile-error" role="alert">{error}</p>}
        </form>
      </section>
      <section className="goals-progress-grid" aria-label="Progresso das metas desta semana">
        <article className="panel goal-progress-card"><div className="panel-title"><span className="title-icon cyan"><Clock3 size={19} /></span><h2>Hoje</h2></div>
          {goals?.dailyMinutesTarget ? <><p className="goal-number">{goals.dailyMinutesCompleted}<span> / {goals.dailyMinutesTarget} min</span></p><progress aria-label="Minutos estudados hoje" max={100} value={minuteProgress} /><p className="goals-note">Tempo aproximado com base nas atividades concluídas.</p></> : <p className="goals-note">Salve uma meta diária acima para acompanhar o progresso aqui.</p>}
        </article>
        <article className="panel goal-progress-card"><div className="panel-title"><span className="title-icon cyan"><CalendarDays size={19} /></span><h2>Esta semana</h2></div>
          {goals?.weeklyActiveDaysTarget ? <><p className="goal-number">{goals.weeklyActiveDaysCompleted}<span> / {goals.weeklyActiveDaysTarget} dias</span></p><progress aria-label="Dias ativos nesta semana" max={100} value={dayProgress} /><p className="goals-note">Conta os dias com atividade concluída ou revisão de vocabulário.</p></> : <p className="goals-note">Salve uma meta de dias ativos acima para acompanhar o progresso aqui.</p>}
          <p className="goals-week-label">Semana iniciada em {goals?.weekStartsAt ?? "—"} (UTC)</p>
        </article>
      </section>
      <p className="goals-footnote">O resumo semanal usa datas UTC. As metas são pessoais e não alteram sua avaliação de fluência.</p>
    </>}
  </main>;
}
