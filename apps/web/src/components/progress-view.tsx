"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, ChartNoAxesColumnIncreasing, CircleHelp, Sparkles } from "lucide-react";
import { EchoaBrand } from "@/components/echoa-brand";
import { PixelBadge, PixelButton, PixelEmptyState, PixelLoadingState, PixelPanel, PixelProgress, PixelSectionHeader } from "@/components/pixel-ui";
import { useUiLanguage, useUiText } from "@/lib/ui-language-provider";
import type { UiDictionary } from "@/lib/ui-language";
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

const english: UiDictionary = {
  "Início": "Home", "HISTÓRICO DE APRENDIZAGEM": "LEARNING HISTORY", "Sua evolução": "Your progress",
  "Acompanhe atividades avaliadas, amostras e estimativas atuais por competência.": "Track scored activities, evidence samples, and current estimates by skill.", "ESTIMATIVAS PROVISÓRIAS": "PROVISIONAL ESTIMATES",
  "Este resumo não traz nota geral nem uma série histórica de proficiência: mostra o ritmo semanal e as estimativas atuais por competência.": "This summary does not show an overall score or proficiency trend. It shows weekly activity and current estimates by skill.",
  "Entre na sua conta para ver sua evolução.": "Sign in to view your progress.", "Não foi possível carregar seu histórico.": "We couldn't load your history.", "Falha ao carregar o histórico.": "Something went wrong while loading your history.",
  "Entrar": "Sign in", "Tentar novamente": "Try again", "Carregando sua evolução…": "Loading your progress…", "Resumo do período": "Period summary",
  "ÚLTIMAS 8 SEMANAS": "LAST 8 WEEKS", "evidências de atividades pontuadas": "scored activity evidence", "A lista para este período foi limitada aos 500 registros mais recentes.": "This period is limited to the 500 most recent records.",
  "COMPETÊNCIAS": "SKILLS", "Competências": "Skills", "com estimativa atual disponível": "with a current estimate", "Cada valor usa evidências pontuadas da própria competência.": "Each value uses scored evidence from that skill.",
  "Atividades pontuadas por semana": "Scored activity by week", "RITMO DE PRÁTICA": "PRACTICE PACE", "Contagens reais de evidências registradas nas oito semanas deste período.": "Actual evidence counts recorded across the eight weeks in this period.",
  "AMOSTRA LIMITADA": "LIMITED SAMPLE", "Evidências pontuadas por semana. {description}": "Scored evidence by week. {description}", "{date}: {count} evidência pontuada": "{date}: {count} scored evidence item", "{date}: {count} evidências pontuadas": "{date}: {count} scored evidence items",
  "Os números mostram contagens; a altura das barras é relativa à semana com mais evidências neste período. Atividades sem avaliação pontuada não entram nesta série.": "Numbers show counts; bar height is relative to the week with the most evidence in this period. Activities without a scored assessment are not included.",
  "Como o histórico ultrapassou 500 registros, as contagens semanais usam somente os 500 mais recentes.": "Because the history exceeds 500 records, weekly counts use only the 500 most recent.",
  "ESTIMATIVAS ATUAIS": "CURRENT ESTIMATES", "Escala interna de 0 a 10, separada por habilidade. Valores ausentes continuam sem pontuação.": "Internal 0–10 scale, reported separately by skill. Missing values remain unscored.",
  "SEM ESTIMATIVA": "NO ESTIMATE", "PROVISÓRIA": "PROVISIONAL", "Aguardando amostra": "Waiting for evidence", "{skill}: estimativa de competência": "{skill} estimate", "Aguardando evidências": "Waiting for evidence",
  "{skill}: estimativa provisória": "{skill} provisional estimate", "{value} de 10": "{value} out of 10", "A estimativa exige resultados pontuados em ao menos três versões distintas de atividades. Ainda não há valor disponível.": "An estimate requires scored results from at least three distinct activity versions. No value is available yet.",
  "{count} observações independentes": "{count} independent observations", "Contagem independente não disponível": "Independent count unavailable", "Confiança heurística: {value}": "Heuristic confidence: {value}", "Atualizada {date}": "Updated {date}",
  "O cálculo é provisório e não calibrado; não corresponde a um nível CEFR. Conclusão de atividade ou participação, por si só, não comprova domínio.": "This calculation is provisional and uncalibrated; it is not a CEFR level. Completing or participating in an activity alone does not demonstrate mastery.",
  "Evidências recentes": "Recent evidence", "RESULTADOS AVALIADOS": "SCORED RESULTS", "O histórico mostra competência, dificuldade, resultado e data. Respostas e textos pessoais não são exibidos.": "History shows skill, difficulty, result, and date. Answers and personal text are not displayed.",
  "Dificuldade {value} de 5": "Difficulty {value} of 5", "Resultado correto": "Correct result", "Precisa revisar": "Needs review", "Sem evidências pontuadas neste período": "No scored evidence in this period",
  "Quando você concluir atividades avaliadas, os resultados aparecerão aqui. Atividades de participação sem pontuação não entram neste histórico.": "Results will appear here after you complete scored activities. Participation activities without a score are not included in this history.",
  "Período analisado: {start} a {end} · dados atualizados em {date}": "Period analyzed: {start} to {end} · data updated {date}", "Explorar lições": "Explore lessons", "8 SEMANAS": "8 WEEKS",
};

function formatDate(value: string, language: string) {
  return new Intl.DateTimeFormat(language, { day: "2-digit", month: "short", timeZone: "UTC" }).format(new Date(value.includes("T") ? value : `${value}T00:00:00Z`));
}

function ProgressChrome({ children, language }: { children: ReactNode; language?: string }) {
  const t = useUiText(english);
  return <main className={`app-shell ${styles.shell}`}>
    <header className={styles.topbar}>
      <EchoaBrand href="/" />
      <div className={styles.topbarRight}>
        {language && <PixelBadge tone="cyan">{language.toUpperCase()} · {t("8 SEMANAS")}</PixelBadge>}
        <PixelButton href="/" variant="secondary"><ArrowLeft size={16} /> {t("Início")}</PixelButton>
      </div>
    </header>
    <div className={styles.content}>
      <PixelPanel className={styles.introPanel}>
        <PixelSectionHeader headingLevel="h1" eyebrow={t("HISTÓRICO DE APRENDIZAGEM")} title={t("Sua evolução")}
          description={t("Acompanhe atividades avaliadas, amostras e estimativas atuais por competência.")}
          icon={<ChartNoAxesColumnIncreasing />} action={<PixelBadge tone="warning">{t("ESTIMATIVAS PROVISÓRIAS")}</PixelBadge>} />
        <p className={styles.integrityNote}><CircleHelp size={16} /> {t("Este resumo não traz nota geral nem uma série histórica de proficiência: mostra o ritmo semanal e as estimativas atuais por competência.")}</p>
      </PixelPanel>
      {children}
    </div>
  </main>;
}

export default function ProgressView() {
  const { language } = useUiLanguage();
  const t = useUiText(english);
  const numberFormat = new Intl.NumberFormat(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const percentFormat = new Intl.NumberFormat(language, { style: "percent", maximumFractionDigits: 0 });
  const fullDateFormat = new Intl.DateTimeFormat(language, { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
  const dayFormat = new Intl.DateTimeFormat(language, { day: "2-digit", timeZone: "UTC" });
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
        <p role="alert">{t(error)}</p>
        {error.startsWith("Entre na sua conta")
          ? <PixelButton href="/entrar">{t("Entrar")}</PixelButton>
          : <PixelButton type="button" onClick={() => { setError(""); setLoadAttempt(attempt => attempt + 1); }}>{t("Tentar novamente")}</PixelButton>}
      </PixelPanel>
      : <PixelLoadingState label={t("Carregando sua evolução…")} />}
  </ProgressChrome>;

  const maximum = Math.max(1, ...progress.weeklyActivity.map(item => item.activities));
  const estimatedSkills = progress.skills.filter(item => item.value !== null).length;
  const periodStart = fullDateFormat.format(new Date(`${progress.windowStart}T00:00:00Z`));
  const periodEnd = fullDateFormat.format(new Date(`${progress.generatedAt}`));
  const chartDescription = progress.weeklyActivity.map(week => {
    const date = fullDateFormat.format(new Date(`${week.weekStart}T00:00:00Z`));
    return t(week.activities === 1 ? "{date}: {count} evidência pontuada" : "{date}: {count} evidências pontuadas", { date, count: week.activities });
  }).join("; ");

  return <ProgressChrome language={progress.language}>
    <section className={styles.overview} aria-label={t("Resumo do período")}>
      <PixelPanel as="article" className={styles.statCard}>
        <PixelBadge tone="cyan">{t("ÚLTIMAS 8 SEMANAS")}</PixelBadge>
        <strong className={styles.statValue}>{progress.totalActivities}{progress.historyCapped ? "+" : ""}</strong>
        <span className={styles.statLabel}>{t("evidências de atividades pontuadas")}</span>
        {progress.historyCapped && <p className={styles.statNote}>{t("A lista para este período foi limitada aos 500 registros mais recentes.")}</p>}
      </PixelPanel>
      <PixelPanel as="article" className={styles.statCard}>
        <PixelBadge tone="neutral">{t("COMPETÊNCIAS")}</PixelBadge>
        <strong className={styles.statValue}>{estimatedSkills} <small>/ 6</small></strong>
        <span className={styles.statLabel}>{t("com estimativa atual disponível")}</span>
        <p className={styles.statNote}>{t("Cada valor usa evidências pontuadas da própria competência.")}</p>
      </PixelPanel>
    </section>

    <PixelPanel className={styles.sectionPanel}>
      <PixelSectionHeader title={t("Atividades pontuadas por semana")} eyebrow={t("RITMO DE PRÁTICA")} icon={<ChartNoAxesColumnIncreasing />}
        description={t("Contagens reais de evidências registradas nas oito semanas deste período.")} />
      <div className={styles.chartPeriod}><span>{periodStart} — {periodEnd}</span>{progress.historyCapped && <PixelBadge tone="warning">{t("AMOSTRA LIMITADA")}</PixelBadge>}</div>
      <div className={styles.weeklyChart} role="img" aria-label={t("Evidências pontuadas por semana. {description}", { description: chartDescription })}>
        {progress.weeklyActivity.map(week => <div className={styles.weekColumn} key={week.weekStart}>
          <strong>{week.activities}</strong>
          <div className={styles.weekBarTrack} aria-hidden="true"><i style={{ height: `${week.activities / maximum * 100}%` }} /></div>
          <time dateTime={week.weekStart} title={formatDate(week.weekStart, language)}>{dayFormat.format(new Date(`${week.weekStart}T00:00:00Z`))}</time>
        </div>)}
      </div>
      <p className={styles.chartNote}>{t("Os números mostram contagens; a altura das barras é relativa à semana com mais evidências neste período. Atividades sem avaliação pontuada não entram nesta série.")}</p>
      {progress.historyCapped && <p className={styles.chartNote}>{t("Como o histórico ultrapassou 500 registros, as contagens semanais usam somente os 500 mais recentes.")}</p>}
    </PixelPanel>

    <PixelPanel className={styles.sectionPanel}>
      <PixelSectionHeader title={t("Competências")} eyebrow={t("ESTIMATIVAS ATUAIS")} icon={<Sparkles />}
        description={t("Escala interna de 0 a 10, separada por habilidade. Valores ausentes continuam sem pontuação.")} />
      <div className={styles.skillGrid}>{progress.skills.map(item => <PixelPanel as="article" className={styles.skillCard} key={item.skill}>
        <div className={styles.skillHeading}>
          <h3>{item.skill}</h3>
          <PixelBadge tone={item.value === null ? "neutral" : "cyan"}>{item.value === null ? t("SEM ESTIMATIVA") : t("PROVISÓRIA")}</PixelBadge>
        </div>
        <strong className={styles.skillValue}>{item.value === null ? t("Aguardando amostra") : <>{numberFormat.format(item.value)} <small>/ 10</small></>}</strong>
        {item.value === null
          ? <div className={styles.skillBar} role="progressbar" aria-label={t("{skill}: estimativa de competência", { skill: item.skill })} aria-valuemin={0} aria-valuemax={10} aria-valuetext={t("Aguardando evidências")}>
            <span aria-hidden="true" />
          </div>
          : <PixelProgress className={styles.skillBar} value={item.value} max={10} label={t("{skill}: estimativa provisória", { skill: item.skill })} valueText={t("{value} de 10", { value: numberFormat.format(item.value) })} />}
        {item.value === null
          ? <p className={styles.skillMeta}>{t("A estimativa exige resultados pontuados em ao menos três versões distintas de atividades. Ainda não há valor disponível.")}</p>
          : <div className={styles.skillMeta}>
            <span>{item.evidenceCount > 0 ? t("{count} observações independentes", { count: item.evidenceCount }) : t("Contagem independente não disponível")}</span>
            {item.confidence !== null && <span>{t("Confiança heurística: {value}", { value: percentFormat.format(item.confidence) })}</span>}
            {item.updatedAt && <time dateTime={item.updatedAt}>{t("Atualizada {date}", { date: formatDate(item.updatedAt, language) })}</time>}
          </div>}
      </PixelPanel>)}</div>
      <p className={styles.caveat}><CircleHelp size={16} /> {t("O cálculo é provisório e não calibrado; não corresponde a um nível CEFR. Conclusão de atividade ou participação, por si só, não comprova domínio.")}</p>
    </PixelPanel>

    <PixelPanel className={styles.sectionPanel}>
      <PixelSectionHeader title={t("Evidências recentes")} eyebrow={t("RESULTADOS AVALIADOS")} icon={<Sparkles />}
        description={t("O histórico mostra competência, dificuldade, resultado e data. Respostas e textos pessoais não são exibidos.")} />
      {progress.recentEvidence.length
        ? <ul className={styles.recentList}>{progress.recentEvidence.map((item, index) => <li key={`${item.observedAt}-${index}`}>
          <div className={styles.evidenceCopy}><strong>{item.skill}</strong><span>{t("Dificuldade {value} de 5", { value: item.difficulty })}</span></div>
          <PixelBadge tone={item.correct ? "success" : "warning"}>{item.correct ? t("Resultado correto") : t("Precisa revisar")}</PixelBadge>
          <time dateTime={item.observedAt}>{formatDate(item.observedAt, language)}</time>
        </li>)}</ul>
        : <PixelEmptyState title={t("Sem evidências pontuadas neste período")}>
          {t("Quando você concluir atividades avaliadas, os resultados aparecerão aqui. Atividades de participação sem pontuação não entram neste histórico.")}
        </PixelEmptyState>}
    </PixelPanel>

    <footer className={styles.footer}>{t("Período analisado: {start} a {end} · dados atualizados em {date}", { start: periodStart, end: periodEnd, date: formatDate(progress.generatedAt, language) })}</footer>
    <Link className={styles.lessonsLink} href="/licoes">{t("Explorar lições")} <ArrowRight size={15} /></Link>
  </ProgressChrome>;
}
