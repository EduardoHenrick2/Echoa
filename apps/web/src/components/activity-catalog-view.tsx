"use client";

import Link from "next/link";
import { EchoaBrand } from "@/components/echoa-brand";
import { PixelBadge, PixelButton, PixelEmptyState, PixelErrorState, PixelIcon, PixelLoadingState, PixelPanel, PixelSectionHeader } from "@/components/pixel-ui";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Layers3, Mic, Headphones, Pencil, Activity as ActivityIcon } from "lucide-react";
import styles from "./activity-catalog.module.css";

type Activity = { code: string; version: string; skill: string; difficulty: number; title: string; introduction: string; question: string; practiceOnly: boolean };

const skillIcons: Record<string, typeof BookOpen> = { Vocabulary: Layers3, Speaking: Mic, Listening: Headphones, Writing: Pencil, Grammar: BookOpen, Reading: BookOpen };
const skillLabels: Record<string, string> = { Vocabulary: "Vocabulário", Speaking: "Fala", Listening: "Compreensão oral", Writing: "Escrita", Grammar: "Gramática", Reading: "Leitura" };

export default function ActivityCatalogView() {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [selectedSkill, setSelectedSkill] = useState("Todas");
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
  const visibleActivities = selectedSkill === "Todas" ? activities : activities.filter(item => item.skill === selectedSkill);

  return <main className={`lesson-shell ${styles.shell}`}>
    <header className={`vocabulary-topbar ${styles.topbar}`}><EchoaBrand href="/" /><Link className="vocabulary-back" href="/"><ArrowLeft size={17} /> Voltar ao início</Link></header>
    <div className={`lesson-content ${styles.content}`}>
      <PixelSectionHeader headingLevel="h1" eyebrow="PRÁTICA ORIGINAL · FEEDBACK DETERMINÍSTICO" title="Lições"
        description="Escolha uma habilidade e pratique com conteúdo original. Atividades de repetição não são avaliações de pronúncia."
        icon={<BookOpen />} action={<Link className={styles.progressLink} href="/evolucao"><ActivityIcon size={16} /> Ver evolução <ArrowRight size={15} /></Link>} />

      {!loading && !error && activities.length > 0 && <section className={styles.catalogControls} aria-label="Filtros do catálogo">
        <div className={styles.catalogSummary}><span>{activities.length} {activities.length === 1 ? "lição disponível" : "lições disponíveis"}</span>
          <span>Progresso pessoal em <Link href="/evolucao">Evolução</Link></span></div>
        <div className={styles.filters} role="group" aria-label="Filtrar por habilidade">
          {["Todas", ...skills].map(skill => <button key={skill} type="button" className={selectedSkill === skill ? styles.filterSelected : styles.filter}
            aria-pressed={selectedSkill === skill} onClick={() => setSelectedSkill(skill)}>
            {skill === "Todas" ? "Todas" : skillLabels[skill] ?? skill}
            <span>{skill === "Todas" ? activities.length : activities.filter(item => item.skill === skill).length}</span>
          </button>)}
        </div>
      </section>}

      {error ? <PixelErrorState title={needsLogin ? "Acesse suas lições" : "Não foi possível carregar"}>
        {error}{needsLogin ? <PixelButton href="/entrar">Entrar <ArrowRight size={16} /></PixelButton>
          : <PixelButton onClick={() => void load()}>Tentar novamente <ArrowRight size={16} /></PixelButton>}
      </PixelErrorState> : loading ? <PixelLoadingState label="Carregando lições…" /> : activities.length === 0 ?
        <PixelEmptyState title="Nenhuma lição disponível ainda">Quando novas atividades forem publicadas, elas aparecerão aqui.</PixelEmptyState> :
          visibleActivities.length === 0 ? <PixelEmptyState title="Nenhuma lição nesta habilidade">Escolha outra habilidade para ver as atividades disponíveis.</PixelEmptyState> :
            <div className={styles.lessonGrid} aria-live="polite">{visibleActivities.map(activity => {
              const Icon = skillIcons[activity.skill] ?? BookOpen;
              return <PixelPanel as="article" className={styles.lessonCard} key={activity.code} aria-labelledby={`lesson-${activity.code}`}>
                <div className={styles.cardTop}><PixelIcon><Icon /></PixelIcon>
                  <div className={styles.badges}><PixelBadge tone="cyan">{skillLabels[activity.skill] ?? activity.skill}</PixelBadge>
                    <PixelBadge>{activity.practiceOnly ? "Prática" : `Nível ${activity.difficulty}`}</PixelBadge></div>
                </div>
                <h2 id={`lesson-${activity.code}`}>{activity.title}</h2>
                <div className={styles.objective}><span>OBJETIVO</span><p>{activity.introduction}</p></div>
                <div className={styles.question}><span>DESAFIO DA LIÇÃO</span><p>{activity.question}</p></div>
                {activity.practiceOnly && <p className={styles.practiceNote}>Participação registrada · sem pontuação de proficiência</p>}
                <PixelButton href={`/licoes/${activity.code}`} className={styles.startButton}>Começar lição <ArrowRight size={16} /></PixelButton>
              </PixelPanel>;
            })}</div>}
      <p className={styles.footnote}>Conteúdo textual original · nenhum áudio seu é enviado a serviços externos</p>
    </div>
  </main>;
}
