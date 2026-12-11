"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, BadgeCheck, LockKeyhole, Trophy } from "lucide-react";

type Achievement = { code: string; name: string; description: string; earnedAt: string | null };
const earnedDate = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "long", year: "numeric", timeZone: "UTC" });

export default function AchievementsView() {
  const [achievements, setAchievements] = useState<Achievement[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void fetch("/api/echoa/achievements", { cache: "no-store" }).then(async response => {
      if (!response.ok) throw new Error(response.status === 401 ? "Entre na sua conta para ver suas conquistas." : "Não foi possível carregar suas conquistas.");
      const data = await response.json() as Achievement[];
      if (active) setAchievements(data);
    }).catch(reason => {
      if (active) setError(reason instanceof Error ? reason.message : "Falha ao carregar as conquistas.");
    });
    return () => { active = false; };
  }, []);

  return <main className="lesson-shell"><div className="lesson-content achievements-content">
    <Link href="/" className="profile-back"><ArrowLeft size={16}/> Voltar ao início</Link>
    <header className="vocabulary-heading"><span className="title-icon cyan"><Trophy size={23}/></span><div><span className="eyebrow"><span className="eyebrow-dot"/> SUA JORNADA</span><h1>Conquistas</h1><p>Marcos de prática registrados na sua conta.</p></div></header>
    {achievements ? <section className="achievement-grid" aria-label="Lista de conquistas">{achievements.map(item => <article className={`panel achievement-card ${item.earnedAt ? "is-earned" : "is-locked"}`} key={item.code}><span className="achievement-icon">{item.earnedAt ? <BadgeCheck size={25}/> : <LockKeyhole size={22}/>}</span><div><h2>{item.name}</h2><p>{item.description}</p>{item.earnedAt ? <time dateTime={item.earnedAt}>Conquistada em {earnedDate.format(new Date(item.earnedAt))}</time> : <span className="achievement-locked-label">Ainda não conquistada</span>}</div></article>)}</section> : <p className="lesson-loading" role={error ? "alert" : "status"}>{error || "Carregando suas conquistas…"}</p>}
  </div></main>;
}
