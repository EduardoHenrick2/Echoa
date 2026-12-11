"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, ChartNoAxesColumnIncreasing, CircleHelp, Sparkles } from "lucide-react";
import { EchoaBrand } from "@/components/echoa-brand";
import { PixelBadge, PixelButton, PixelEmptyState, PixelLoadingState, PixelPanel, PixelProgress, PixelSectionHeader } from "@/components/pixel-ui";
import styles from "./progress-view.module.css";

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
const percentFormat = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 0 });
const dateFormat = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", timeZone: "UTC" });
const fullDateFormat = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const dayFormat = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", timeZone: "UTC" });

function formatDate(value: string) {
  return dateFormat.format(new Date(value.includes("T") ? value : `${value}T00:00:00Z`));
}

function ProgressChrome({ children, language }: { children: ReactNode; language?: string }) {
  return <main className={`app-shell ${styles.shell}`}>
    <header className={styles.topbar}>
      <EchoaBrand href="/" />
      <div className={styles.topbarRight}>
        {language && <PixelBadge tone="cyan">{language.toUpperCase()} · 8 SEMANAS</PixelBadge>}
        <PixelButton href="/" variant="secondary"><ArrowLeft size={16} /> Início</PixelButton>
      </div>
    </header>
    <div className={styles.content}>
      <PixelPanel className={styles.introPanel}>
        <PixelSectionHeader headingLevel="h1" eyebrow="HISTÓRICO DE APRENDIZAGEM" title="Sua evolução"
          description="Acompanhe atividades avaliadas, amostras e estimativas atuais por competência."
          icon={<ChartNoAxesColumnIncreasing />} action={<PixelBadge tone="warning">ESTIMATIVAS PROVISÓRIAS</PixelBadge>} />
        <p className={styles.integrityNote}><CircleHelp size={16} /> Este resumo não traz nota geral nem uma série histórica de proficiência: mostra o ritmo semanal e as estimativas atuais por competência.</p>
      </PixelPanel>
      {children}
    </div>
  </main>;
}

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

  if (!progress) return <ProgressChrome>
    {error
      ? <PixelPanel className={`progress-load-error ${styles.errorPanel}`}>
        <p role="alert">{error}</p>
        {error.startsWith("Entre na sua conta")
          ? <PixelButton href="/entrar">Entrar</PixelButton>
          : <PixelButton type="button" onClick={() => { setError(""); setLoadAttempt(attempt => attempt + 1); }}>Tentar novamente</PixelButton>}
      </PixelPanel>
      : <PixelLoadingState label="Carregando sua evolução…" />}
  </ProgressChrome>;

  const maximum = Math.max(1, ...progress.weeklyActivity.map(item => item.activities));
  const estimatedSkills = progress.skills.filter(item => item.value !== null).length;
  const periodStart = fullDateFormat.format(new Date(`${progress.windowStart}T00:00:00Z`));
  const periodEnd = fullDateFormat.format(new Date(`${progress.generatedAt}`));
  const chartDescription = progress.weeklyActivity.map(week => {
    const date = fullDateFormat.format(new Date(`${week.weekStart}T00:00:00Z`));
    return `${date}: ${week.activities} ${week.activities === 1 ? "evidência pontuada" : "evidências pontuadas"}`;
  }).join("; ");

  return <ProgressChrome language={progress.language}>
    <section className={styles.overview} aria-label="Resumo do período">
      <PixelPanel as="article" className={styles.statCard}>
        <PixelBadge tone="cyan">ÚLTIMAS 8 SEMANAS</PixelBadge>
        <strong className={styles.statValue}>{progress.totalActivities}{progress.historyCapped ? "+" : ""}</strong>
        <span className={styles.statLabel}>evidências de atividades pontuadas</span>
        {progress.historyCapped && <p className={styles.statNote}>A lista para este período foi limitada aos 500 registros mais recentes.</p>}
      </PixelPanel>
      <PixelPanel as="article" className={styles.statCard}>
        <PixelBadge tone="neutral">COMPETÊNCIAS</PixelBadge>
        <strong className={styles.statValue}>{estimatedSkills} <small>/ 6</small></strong>
        <span className={styles.statLabel}>com estimativa atual disponível</span>
        <p className={styles.statNote}>Cada valor usa evidências pontuadas da própria competência.</p>
      </PixelPanel>
    </section>

    <PixelPanel className={styles.sectionPanel}>
      <PixelSectionHeader title="Atividades pontuadas por semana" eyebrow="RITMO DE PRÁTICA" icon={<ChartNoAxesColumnIncreasing />}
        description="Contagens reais de evidências registradas nas oito semanas deste período." />
      <div className={styles.chartPeriod}><span>{periodStart} — {periodEnd}</span>{progress.historyCapped && <PixelBadge tone="warning">AMOSTRA LIMITADA</PixelBadge>}</div>
      <div className={styles.weeklyChart} role="img" aria-label={`Evidências pontuadas por semana. ${chartDescription}`}>
        {progress.weeklyActivity.map(week => <div className={styles.weekColumn} key={week.weekStart}>
          <strong>{week.activities}</strong>
          <div className={styles.weekBarTrack} aria-hidden="true"><i style={{ height: `${week.activities / maximum * 100}%` }} /></div>
          <time dateTime={week.weekStart} title={formatDate(week.weekStart)}>{dayFormat.format(new Date(`${week.weekStart}T00:00:00Z`))}</time>
        </div>)}
      </div>
      <p className={styles.chartNote}>Os números mostram contagens; a altura das barras é relativa à semana com mais evidências neste período. Atividades sem avaliação pontuada não entram nesta série.</p>
      {progress.historyCapped && <p className={styles.chartNote}>Como o histórico ultrapassou 500 registros, as contagens semanais usam somente os 500 mais recentes.</p>}
    </PixelPanel>

    <PixelPanel className={styles.sectionPanel}>
      <PixelSectionHeader title="Competências" eyebrow="ESTIMATIVAS ATUAIS" icon={<Sparkles />}
        description="Escala interna de 0 a 10, separada por habilidade. Valores ausentes continuam sem pontuação." />
      <div className={styles.skillGrid}>{progress.skills.map(item => <PixelPanel as="article" className={styles.skillCard} key={item.skill}>
        <div className={styles.skillHeading}>
          <h3>{item.skill}</h3>
          <PixelBadge tone={item.value === null ? "neutral" : "cyan"}>{item.value === null ? "SEM ESTIMATIVA" : "PROVISÓRIA"}</PixelBadge>
        </div>
        <strong className={styles.skillValue}>{item.value === null ? "Aguardando amostra" : <>{numberFormat.format(item.value)} <small>/ 10</small></>}</strong>
        {item.value === null
          ? <div className={styles.skillBar} role="progressbar" aria-label={`${item.skill}: estimativa de competência`} aria-valuemin={0} aria-valuemax={10} aria-valuetext="Aguardando evidências">
            <span aria-hidden="true" />
          </div>
          : <PixelProgress className={styles.skillBar} value={item.value} max={10} label={`${item.skill}: estimativa provisória`} valueText={`${numberFormat.format(item.value)} de 10`} />}
        {item.value === null
          ? <p className={styles.skillMeta}>A estimativa exige resultados pontuados em ao menos três versões distintas de atividades. Ainda não há valor disponível.</p>
          : <div className={styles.skillMeta}>
            <span>{item.evidenceCount > 0 ? `${item.evidenceCount} observações independentes` : "Contagem independente não disponível"}</span>
            {item.confidence !== null && <span>Confiança heurística: {percentFormat.format(item.confidence)}</span>}
            {item.updatedAt && <time dateTime={item.updatedAt}>Atualizada {formatDate(item.updatedAt)}</time>}
          </div>}
      </PixelPanel>)}</div>
      <p className={styles.caveat}><CircleHelp size={16} /> O cálculo é provisório e não calibrado; não corresponde a um nível CEFR. Conclusão de atividade ou participação, por si só, não comprova domínio.</p>
    </PixelPanel>

    <PixelPanel className={styles.sectionPanel}>
      <PixelSectionHeader title="Evidências recentes" eyebrow="RESULTADOS AVALIADOS" icon={<Sparkles />}
        description="O histórico mostra competência, dificuldade, resultado e data. Respostas e textos pessoais não são exibidos." />
      {progress.recentEvidence.length
        ? <ul className={styles.recentList}>{progress.recentEvidence.map((item, index) => <li key={`${item.observedAt}-${index}`}>
          <div className={styles.evidenceCopy}><strong>{item.skill}</strong><span>Dificuldade {item.difficulty} de 5</span></div>
          <PixelBadge tone={item.correct ? "success" : "warning"}>{item.correct ? "Resultado correto" : "Precisa revisar"}</PixelBadge>
          <time dateTime={item.observedAt}>{formatDate(item.observedAt)}</time>
        </li>)}</ul>
        : <PixelEmptyState title="Sem evidências pontuadas neste período">
          Quando você concluir atividades avaliadas, os resultados aparecerão aqui. Atividades de participação sem pontuação não entram neste histórico.
        </PixelEmptyState>}
    </PixelPanel>

    <footer className={styles.footer}>Período analisado: {periodStart} a {periodEnd} · dados atualizados em {formatDate(progress.generatedAt)}</footer>
    <Link className={styles.lessonsLink} href="/licoes">Explorar lições <ArrowRight size={15} /></Link>
  </ProgressChrome>;
}
