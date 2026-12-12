"use client";

import Link from "next/link";
import { EchoaBrand } from "@/components/echoa-brand";
import { PixelBadge, PixelButton, PixelEmptyState, PixelErrorState, PixelIcon, PixelLoadingState, PixelPanel, PixelSectionHeader } from "@/components/pixel-ui";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Layers3, Mic, Headphones, Pencil, Activity as ActivityIcon } from "lucide-react";
import { useUiLanguage, useUiText } from "@/lib/ui-language-provider";
import type { UiDictionary } from "@/lib/ui-language";
import styles from "./activity-catalog.module.css";

type Activity = { code: string; version: string; skill: string; difficulty: number; title: string; introduction: string; question: string; practiceOnly: boolean };

const skillIcons: Record<string, typeof BookOpen> = { Vocabulary: Layers3, Speaking: Mic, Listening: Headphones, Writing: Pencil, Grammar: BookOpen, Reading: BookOpen };
const skillLabels: Record<string, string> = { Vocabulary: "Vocabulário", Speaking: "Fala", Listening: "Compreensão oral", Writing: "Escrita", Grammar: "Gramática", Reading: "Leitura" };
const EN: UiDictionary = {
  "Entre na sua conta para abrir as lições.": "Sign in to open your lessons.",
  "As lições estão temporariamente indisponíveis. Tente novamente.": "Lessons are temporarily unavailable. Try again.",
  "Voltar ao início": "Back to home", "PRÁTICA ORIGINAL · FEEDBACK DETERMINÍSTICO": "ORIGINAL PRACTICE · FIXED FEEDBACK",
  "Lições": "Lessons", "Escolha uma habilidade e pratique com conteúdo original. Atividades de repetição não são avaliações de pronúncia.": "Choose a skill and practice with original content. Repeat-after-me activities are not pronunciation assessments.",
  "Ver evolução": "View progress", "Filtros do catálogo": "Catalog filters", "lição disponível": "lesson available", "lições disponíveis": "lessons available",
  "Progresso pessoal em": "Personal progress in", "Filtrar por habilidade": "Filter by skill", "Todas": "All skills", "Acesse suas lições": "Access your lessons",
  "Não foi possível carregar": "Could not load", "Entrar": "Sign in", "Tentar novamente": "Try again", "Carregando lições…": "Loading lessons…",
  "Nenhuma lição disponível ainda": "No lessons available yet", "Quando novas atividades forem publicadas, elas aparecerão aqui.": "New activities will appear here when they are published.",
  "Nenhuma lição nesta habilidade": "No lessons for this skill", "Escolha outra habilidade para ver as atividades disponíveis.": "Choose another skill to see available activities.",
  "Prática": "Practice", "OBJETIVO": "OBJECTIVE", "DESAFIO DA LIÇÃO": "LESSON CHALLENGE", "Participação registrada · sem pontuação de proficiência": "Participation recorded · not scored for proficiency",
  "Começar lição": "Start lesson", "Conteúdo textual original · nenhum áudio seu é enviado a serviços externos": "Original written content · none of your audio is sent to external services",
  "Evolução": "Progress", "Nível": "Level",
  "Vocabulário": "Vocabulary", "Fala": "Speaking", "Compreensão oral": "Listening", "Escrita": "Writing", "Gramática": "Grammar", "Leitura": "Reading",
  "Listening: a library announcement": "Listening: a library announcement", "Listen for the time and the area affected by a temporary closure.": "Listen for the time and the area affected by a temporary closure.",
};

export default function ActivityCatalogView() {
  const { language } = useUiLanguage();
  const t = useUiText(EN);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [selectedSkill, setSelectedSkill] = useState("All");
  const load = useCallback(async () => {
    setLoading(true); setError(null); setNeedsLogin(false);
    let loginRequired = false;
    try {
      const response = await fetch("/api/echoa/activities", { cache: "no-store" });
      if (response.status === 401) { loginRequired = true; throw new Error(); }
      if (!response.ok) throw new Error();
      setActivities(await response.json() as Activity[]);
    } catch {
      setNeedsLogin(loginRequired);
      setError(loginRequired ? "Entre na sua conta para abrir as lições." : "As lições estão temporariamente indisponíveis. Tente novamente.");
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timer); }, [load]);

  const skills = useMemo(() => [...new Set(activities.map(item => item.skill))], [activities]);
  const visibleActivities = selectedSkill === "All" ? activities : activities.filter(item => item.skill === selectedSkill);

  return <main className={`lesson-shell ${styles.shell}`}>
    <header className={`vocabulary-topbar ${styles.topbar}`}><EchoaBrand href="/" /><Link className="vocabulary-back" href="/"><ArrowLeft size={17} /> {t("Voltar ao início")}</Link></header>
    <div className={`lesson-content ${styles.content}`}>
      <PixelSectionHeader headingLevel="h1" eyebrow={t("PRÁTICA ORIGINAL · FEEDBACK DETERMINÍSTICO")} title={t("Lições")}
        description={t("Escolha uma habilidade e pratique com conteúdo original. Atividades de repetição não são avaliações de pronúncia.")}
        icon={<BookOpen />} action={<Link className={styles.progressLink} href="/evolucao"><ActivityIcon size={16} /> {t("Ver evolução")} <ArrowRight size={15} /></Link>} />

      {!loading && !error && activities.length > 0 && <section className={styles.catalogControls} aria-label={t("Filtros do catálogo")}>
        <div className={styles.catalogSummary}><span>{new Intl.NumberFormat(language).format(activities.length)} {language === "en-US" ? activities.length === 1 ? "lesson available" : "lessons available" : t(activities.length === 1 ? "lição disponível" : "lições disponíveis")}</span>
          <span>{t("Progresso pessoal em")} <Link href="/evolucao">{t("Evolução")}</Link></span></div>
        <div className={styles.filters} role="group" aria-label={t("Filtrar por habilidade")}>
          {["All", ...skills].map(skill => <button key={skill} type="button" className={selectedSkill === skill ? styles.filterSelected : styles.filter}
            aria-pressed={selectedSkill === skill} onClick={() => setSelectedSkill(skill)}>
            {skill === "All" ? t("Todas") : t(skillLabels[skill] ?? skill)}
            <span>{new Intl.NumberFormat(language).format(skill === "All" ? activities.length : activities.filter(item => item.skill === skill).length)}</span>
          </button>)}
        </div>
      </section>}

      {error ? <PixelErrorState title={t(needsLogin ? "Acesse suas lições" : "Não foi possível carregar")}>
        {t(error)}{needsLogin ? <PixelButton href="/entrar">{t("Entrar")} <ArrowRight size={16} /></PixelButton>
          : <PixelButton onClick={() => void load()}>{t("Tentar novamente")} <ArrowRight size={16} /></PixelButton>}
      </PixelErrorState> : loading ? <PixelLoadingState label={t("Carregando lições…")} /> : activities.length === 0 ?
        <PixelEmptyState title={t("Nenhuma lição disponível ainda")}>{t("Quando novas atividades forem publicadas, elas aparecerão aqui.")}</PixelEmptyState> :
          visibleActivities.length === 0 ? <PixelEmptyState title={t("Nenhuma lição nesta habilidade")}>{t("Escolha outra habilidade para ver as atividades disponíveis.")}</PixelEmptyState> :
            <div className={styles.lessonGrid} aria-live="polite">{visibleActivities.map(activity => {
              const Icon = skillIcons[activity.skill] ?? BookOpen;
              return <PixelPanel as="article" className={styles.lessonCard} key={activity.code} aria-labelledby={`lesson-${activity.code}`}>
                <div className={styles.cardTop}><PixelIcon><Icon /></PixelIcon>
                  <div className={styles.badges}><PixelBadge tone="cyan">{t(skillLabels[activity.skill] ?? activity.skill)}</PixelBadge>
                    <PixelBadge>{activity.practiceOnly ? t("Prática") : `${t("Nível")} ${activity.difficulty}`}</PixelBadge></div>
                </div>
                <h2 id={`lesson-${activity.code}`}>{t(activity.title)}</h2>
                <div className={styles.objective}><span>{t("OBJETIVO")}</span><p>{t(activity.introduction)}</p></div>
                <div className={styles.question}><span>{t("DESAFIO DA LIÇÃO")}</span><p>{t(activity.question)}</p></div>
                {activity.practiceOnly && <p className={styles.practiceNote}>{t("Participação registrada · sem pontuação de proficiência")}</p>}
                <PixelButton href={`/licoes/${activity.code}`} className={styles.startButton}>{t("Começar lição")} <ArrowRight size={16} /></PixelButton>
              </PixelPanel>;
            })}</div>}
      <p className={styles.footnote}>{t("Conteúdo textual original · nenhum áudio seu é enviado a serviços externos")}</p>
    </div>
  </main>;
}
