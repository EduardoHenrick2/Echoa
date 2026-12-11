"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, AudioLines, BookOpen, Layers3, Mic } from "lucide-react";

type Activity = { code: string; version: string; skill: string; difficulty: number; title: string; introduction: string; question: string; practiceOnly: boolean };

export default function ActivityCatalogView() {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [needsLogin, setNeedsLogin] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNeedsLogin(false);
    let loginRequired = false;
    try {
      const response = await fetch("/api/echoa/activities", { cache: "no-store" });
      if (response.status === 401) {
        loginRequired = true;
        throw new Error();
      }
      if (!response.ok) throw new Error();
      setActivities(await response.json() as Activity[]);
    } catch {
      setNeedsLogin(loginRequired);
      setError(loginRequired ? "Entre na sua conta para abrir as lições." : "As lições estão temporariamente indisponíveis. Tente novamente.");
    }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timer); }, [load]);

  return <main className="lesson-shell"><header className="vocabulary-topbar"><Link className="brand" href="/"><span className="brand-mark"><b>E</b><AudioLines size={20}/></span><span>Echoa</span></Link><Link className="vocabulary-back" href="/"><ArrowLeft size={17}/> Voltar ao início</Link></header><div className="lesson-content"><div className="vocabulary-heading"><span className="title-icon cyan"><BookOpen size={21}/></span><div><p className="eyebrow">PRÁTICA ORIGINAL, FEEDBACK DETERMINÍSTICO</p><h1>Lições</h1><p>Pratique suas competências com conteúdo original; atividades de repetição não são avaliações de pronúncia.</p></div></div>{error ? <section className="panel lesson-state"><p role="alert">{error}</p>{needsLogin ? <Link className="primary-button" href="/entrar">Entrar <ArrowRight size={16}/></Link> : <button className="primary-button" type="button" onClick={() => void load()}>Tentar novamente <ArrowRight size={16}/></button>}</section> : loading ? <p className="lesson-loading">Carregando lições...</p> : <div className="lesson-grid">{activities.map(activity => <article className="panel lesson-card" key={activity.code}><div className="lesson-card-heading"><span className="title-icon cyan">{activity.skill === "Vocabulary" ? <Layers3 size={19}/> : activity.skill === "Speaking" ? <Mic size={19}/> : <BookOpen size={19}/>}</span><span className="lesson-skill">{activity.skill} · {activity.practiceOnly ? "Prática" : `Nível ${activity.difficulty}`}</span></div><h2>{activity.title}</h2><p>{activity.introduction}</p><div className="lesson-question-preview">{activity.question}</div>{activity.practiceOnly && <p className="lesson-skill">Participação registrada · sem pontuação de proficiência</p>}<Link className="primary-button" href={`/licoes/${activity.code}`}>Começar lição <ArrowRight size={16}/></Link></article>)}</div>}<p className="lesson-footnote">Conteúdo textual original · sem áudio enviado a serviços externos</p></div></main>;
}
