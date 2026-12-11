"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, ChartNoAxesColumnIncreasing, CircleHelp, Sparkles } from "lucide-react";

type Skill = { skill: string; value: number | null; confidence: number | null; evidenceCount: number; updatedAt: string | null };
type Progress = {
  language: string;
  windowStart: string;
  generatedAt: string;
  totalActivities: number;
  historyCapped: boolean;
  skills: Skill[];
  weeklyActivity: { weekStart: string; activities: number }[];
  recentEvidence: { skill: string; difficulty: number; correct: boolean; observedAt: string }[];
};

const numberFormat = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const dateFormat = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", timeZone: "UTC" });

export default function ProgressView() {
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void fetch("/api/echoa/progress", { cache: "no-store" }).then(async response => {
      if (!response.ok) throw new Error(response.status === 401 ? "Entre na sua conta para ver sua evolução." : "Não foi possível carregar seu histórico.");
      const data = await response.json() as Progress;
      if (active) setProgress(data);
    }).catch(reason => {
      if (active) setError(reason instanceof Error ? reason.message : "Falha ao carregar o histórico.");
    });
    return () => { active = false; };
  }, [loadAttempt]);

  if (!progress) return <main className="lesson-shell"><div className="lesson-content progress-content"><Link href="/" className="profile-back"><ArrowLeft size={16}/> Voltar ao início</Link><header className="vocabulary-heading"><span className="title-icon cyan"><ChartNoAxesColumnIncreasing size={20}/></span><div><h1>Sua evolução</h1><p>Veja o que você praticou e os sinais que o histórico já permite estimar.</p></div></header>{error
    ? <section className="panel lesson-state progress-load-error"><p role="alert">{error}</p>{error.startsWith("Entre na sua conta")
      ? <Link className="primary-button" href="/entrar">Entrar</Link>
      : <button className="primary-button" type="button" onClick={() => { setError(""); setLoadAttempt(attempt => attempt + 1); }}>Tentar novamente</button>}</section>
    : <p className="lesson-loading" role="status">Carregando sua evolução…</p>}</div></main>;

  const maximum = Math.max(1, ...progress.weeklyActivity.map(item => item.activities));
  const totalEstimateEvidence = progress.skills.reduce((total, item) => total + item.evidenceCount, 0);

  return <main className="lesson-shell"><div className="lesson-content progress-content">
    <Link href="/" className="profile-back"><ArrowLeft size={16}/> Voltar ao início</Link>
    <header className="vocabulary-heading"><div><span className="eyebrow"><span className="eyebrow-dot"/> SUA JORNADA · {progress.language.toUpperCase()}</span><h1>Sua evolução</h1><p>Veja o que você praticou e os sinais que o histórico já permite estimar.</p></div></header>

    <section className="progress-overview">
      <article className="panel progress-stat"><span className="title-icon cyan"><ChartNoAxesColumnIncreasing size={20}/></span><strong>{progress.historyCapped ? `${progress.totalActivities}+` : progress.totalActivities}</strong><span>atividades nas últimas 8 semanas</span></article>
      <article className="panel progress-stat"><span className="title-icon cyan"><Sparkles size={20}/></span><strong>{totalEstimateEvidence}</strong><span>observações independentes usadas nas estimativas</span></article>
    </section>

    <section className="panel progress-panel"><div className="panel-title"><span className="title-icon cyan"><ChartNoAxesColumnIncreasing size={20}/></span><h2>Ritmo de prática</h2></div>
      <div className="weekly-chart" role="img" aria-label="Atividades concluídas por semana nas últimas oito semanas">{progress.weeklyActivity.map(week => <div className="week-column" key={week.weekStart}><strong>{week.activities || ""}</strong><div className="week-bar-track"><i style={{ height: `${week.activities ? Math.max(8, (week.activities / maximum) * 100) : 0}%` }}/></div><span>{dateFormat.format(new Date(`${week.weekStart}T00:00:00Z`))}</span></div>)}</div>
      {progress.historyCapped && <p className="progress-explainer">O gráfico considera as 500 atividades mais recentes do período.</p>}
    </section>

    <section className="panel progress-panel"><div className="panel-title"><span className="title-icon cyan"><Sparkles size={20}/></span><h2>Competências</h2></div>
      <p className="progress-explainer">A escala de 0 a 10 é uma estimativa interna. Ela só aparece após três atividades distintas pontuadas na competência; não representa um nível CEFR.</p>
      <div className="progress-skill-grid">{progress.skills.map(item => <article className="progress-skill" key={item.skill}><div><h3>{item.skill}</h3><strong>{item.value === null ? "Aguardando evidências" : `${numberFormat.format(item.value)} / 10`}</strong></div><div
        className="progress-skill-track"
        role="progressbar"
        aria-label={`${item.skill}: estimativa de competência`}
        aria-valuemin={0}
        aria-valuemax={10}
        aria-valuenow={item.value ?? undefined}
        aria-valuetext={item.value === null ? "Aguardando evidências" : `${numberFormat.format(item.value)} de 10`}
      ><i aria-hidden="true" style={{ width: `${item.value === null ? 0 : Math.max(0, Math.min(100, item.value * 10))}%` }}/></div><span>{item.evidenceCount} atividades independentes{item.confidence !== null ? ` · confiança heurística ${Math.round(item.confidence * 100)}%` : ""}</span></article>)}</div>
      <p className="progress-caveat"><CircleHelp size={15}/> Os pesos são regras provisórias e ainda não foram calibrados como avaliação de proficiência.</p>
    </section>

    <section className="panel progress-panel"><div className="panel-title"><span className="title-icon cyan"><ChartNoAxesColumnIncreasing size={20}/></span><h2>Atividades recentes</h2></div>
      {progress.recentEvidence.length ? <ul className="progress-recent">{progress.recentEvidence.map((item, index) => <li key={`${item.observedAt}-${index}`}><span className={`evidence-result ${item.correct ? "correct" : "incorrect"}`} aria-label={item.correct ? "Resposta correta" : "Resposta incorreta"}>{item.correct ? "✓" : "•"}</span><span><strong>{item.skill}</strong><small>Dificuldade {item.difficulty} de 5</small></span><time dateTime={item.observedAt}>{dateFormat.format(new Date(item.observedAt))}</time></li>)}</ul> : <p className="progress-empty">Quando você concluir atividades avaliadas, elas aparecerão aqui.</p>}
    </section>
    <footer className="progress-footer">Histórico desde {dateFormat.format(new Date(`${progress.windowStart}T00:00:00Z`))} · atualizado {dateFormat.format(new Date(progress.generatedAt))}</footer>
  </div></main>;
}
