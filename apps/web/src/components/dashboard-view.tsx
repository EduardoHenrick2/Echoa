"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowRight, AudioLines, BookOpen, CalendarDays, Check, ChevronDown,
  ChevronRight, Flame, Headphones, House, Layers3, Lightbulb,
  MessageCircle, Mic2, Pencil, Play, Sparkles, Trophy, ChartNoAxesColumnIncreasing,
} from "lucide-react";
import type { DashboardData, PlanStatus, SkillName } from "@/lib/dashboard";

const navigation = [
  { label: "Início", icon: House }, { label: "Lições", icon: BookOpen },
  { label: "Músicas", icon: AudioLines }, { label: "Tutor IA", icon: MessageCircle },
  { label: "Vocabulário", icon: Layers3 }, { label: "Evolução", icon: ChartNoAxesColumnIncreasing },
  { label: "Conquistas", icon: Trophy }, { label: "Metas", icon: CalendarDays }, { label: "Agenda", icon: CalendarDays },
];

const mobileNavigationLabels: Record<string, string> = {
  "Início": "Início",
  "Lições": "Lições",
  "Músicas": "Música",
  "Tutor IA": "Tutor",
  "Vocabulário": "Palavras",
  "Evolução": "Evolução",
  "Conquistas": "Prêmios",
  "Metas": "Metas",
  "Agenda": "Agenda",
};

function NavigationLabel({ label }: { label: string }) {
  return <><span className="nav-label-full">{label}</span><span className="nav-label-mobile" aria-hidden="true">{mobileNavigationLabels[label] ?? label}</span></>;
}

const skillIcons: Record<SkillName, typeof Headphones> = {
  Listening: Headphones,
  Speaking: MessageCircle,
  Reading: BookOpen,
  Writing: Pencil,
  Grammar: Layers3,
  Vocabulary: Sparkles,
};

function planIcon(title: string) {
  const normalized = title.toLocaleLowerCase();
  if (normalized.includes("conversa") || normalized.includes("speaking")) return Mic2;
  if (normalized.includes("vocabul")) return Layers3;
  if (normalized.includes("exerc")) return Check;
  return BookOpen;
}

function formatScore(value: number | null) {
  return value === null ? "—" : value.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function statusLabel(status: PlanStatus) {
  switch (status) {
    case "Available": return "Disponível";
    case "InProgress": return "Em andamento";
    case "Completed": return "Concluída";
    default: return "Pendente";
  }
}

function JourneyMap({ score }: { score: number | null }) {
  const current = score ?? 0;
  const previous = Math.max(0, Math.floor(current * 10 - 1) / 10);
  const next = Math.min(10, Math.round(current * 10 + 1) / 10);
  const following = Math.min(10, Math.round(current * 10 + 2) / 10);
  const format = (value: number) => value.toFixed(1);
  return (
    <div className="journey-map" aria-label={`Jornada de inglês: etapa ${format(current)} atual, próxima etapa ${format(next)}`}>
      <Image className="journey-art" src="/art/journey-islands.svg" alt="" fill sizes="(max-width: 720px) 100vw, 60vw" loading="eager" aria-hidden="true" />
      <svg className="route" viewBox="0 0 820 250" preserveAspectRatio="none" aria-hidden="true">
        <path d="M90 174 C160 182 170 192 232 176 S320 166 372 176 S445 183 494 166 S579 148 632 149 S708 125 746 119" />
      </svg>
      <div className="map-node node-one">{format(previous)}</div><div className="map-node node-two">{score === null ? "—" : format(current)}<span className="you-pin">você</span></div>
      <div className="map-node node-three">{format(next)}</div><div className="map-node node-four">{format(following)}</div>
      <span className="map-spark">✦</span>
    </div>
  );
}

function EchoMascot() {
  return <div className="mascot" aria-hidden="true"><span className="mascot-wave">♪</span><span className="mascot-eyes">● ●</span><span className="mascot-mouth">⌣</span><i /></div>;
}

export default function DashboardView({ data }: { data: DashboardData }) {
  const [activeNav, setActiveNav] = useState("Início");
  const planItems = data.dailyPlan;
  const router = useRouter();
  const initialActive = Math.max(0, planItems.findIndex((item) => item.status === "Available" || item.status === "InProgress"));
  const [activeTask, setActiveTask] = useState(initialActive);
  const completedCount = planItems.filter((item) => item.status === "Completed").length;
  const totalMinutes = planItems.reduce((total, item) => total + item.durationMinutes, 0);
  const weakestSkill = data.competencies.filter((item) => item.value !== null).toSorted((a, b) => a.value! - b.value!)[0];
  const scorePercent = data.fluencyScore === null ? 0 : Math.max(0, Math.min(100, data.fluencyScore * 10));

  function selectActivity(index: number) {
    setActiveTask(index);
    const item = planItems[index];
    if (!item || item.id.startsWith("demo-")) return;
    if (item.title.toLocaleLowerCase().includes("vocabul")) { router.push("/vocabulario"); return; }
    if (!item.activityCode || !["Available", "InProgress"].includes(item.status)) return;
    router.push(`/licoes/${item.activityCode}?planItemId=${item.id}`);
  }
  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#inicio" aria-label="Echoa início"><span className="brand-mark"><b>E</b><AudioLines size={20} strokeWidth={2.8} /></span><span>Echoa</span></a>
        <div className="topbar-divider" />
        <div className="top-stats"><div className="top-stat streak"><Flame /><strong>{data.streakDays} dias</strong></div><div className="top-stat xp"><span className="xp-gem">✣</span><strong>{data.totalXp.toLocaleString("pt-BR")} XP</strong></div><div className="top-stat level"><strong>Nível {data.gameLevel}</strong></div></div>
        <Link href="/perfil" className="profile-button" aria-label={`Perfil de ${data.learner.displayName || "aprendiz"}`}><span>{(data.learner.displayName || "E").charAt(0).toUpperCase()}</span><ChevronDown size={17} /></Link>
      </header>

      <aside className="sidebar" aria-label="Navegação principal">
        <nav>{navigation.map(({ label, icon: Icon }) => ["Vocabulário", "Tutor IA", "Lições", "Músicas", "Evolução", "Conquistas", "Metas"].includes(label) ? <Link key={label} href={label === "Vocabulário" ? "/vocabulario" : label === "Tutor IA" ? "/tutor" : label === "Lições" ? "/licoes" : label === "Músicas" ? "/musicas" : label === "Evolução" ? "/evolucao" : label === "Metas" ? "/metas" : "/conquistas"} aria-label={label} aria-current={activeNav === label ? "page" : undefined} className={`nav-item ${activeNav === label ? "selected" : ""}`}><Icon size={22} strokeWidth={2.1} /><NavigationLabel label={label} /></Link> : <button key={label} aria-label={label} aria-current={activeNav === label ? "page" : undefined} className={`nav-item ${activeNav === label ? "selected" : ""}`} onClick={() => setActiveNav(label)}><Icon size={22} strokeWidth={2.1} /><NavigationLabel label={label} />{activeNav === label && <span className="nav-current" />}</button>)}</nav>
        <div className="sidebar-art" aria-hidden="true"><span>◢</span><span>◢</span><span>▰</span></div>
      </aside>

      <section className="dashboard" id="inicio">
        <div className="dashboard-heading"><div><div className="eyebrow"><span className="eyebrow-dot" /> OLÁ, {(data.learner.displayName || "APRENDIZ").toLocaleUpperCase("pt-BR")} {data.isDemo && <span className="demo-badge">DEMONSTRAÇÃO</span>}</div><h1>Continue <span>evoluindo</span></h1><p>Seu inglês está avançando. Veja o próximo passo da sua jornada.</p></div><div className="heading-spark">✦</div></div>

        <div className="dashboard-grid">
          <div className="left-column">
            <section className="panel journey-panel"><div className="panel-title"><span className="title-icon cyan"><AudioLines size={21} /></span><h2>Sua jornada</h2><span className="journey-caption">Inglês <span>·</span> {data.learner.learningLanguage.toUpperCase()}</span></div><JourneyMap score={data.fluencyScore} /></section>

            <div className="lower-grid">
              <section className="panel plan-panel"><div className="panel-title"><span className="title-icon cyan"><CalendarDays size={20} /></span><h2>Plano de hoje</h2><span className="plan-total">≈ {totalMinutes} min</span></div>
                {planItems.length > 0 ? <div className="plan-list">{planItems.map((task, index) => {const Icon=planIcon(task.title);const isActive=activeTask===index;const isDone=task.status==="Completed";return <button key={task.id} aria-pressed={isActive} aria-label={`${task.title}, ${task.detail}, ${task.durationMinutes} minutos, ${statusLabel(task.status)}${task.status==="InProgress"?", retomar atividade":""}`} className={`plan-row ${isActive?"task-active":""} ${isDone?"task-done":""}`} onClick={()=>selectActivity(index)}><span className="task-number">{isDone?<Check size={13}/>:`0${index+1}`}</span><Icon className="task-icon" size={17}/><span className="task-copy"><strong>{task.title}</strong><span>· {task.detail}</span></span><span className="task-time">≈ {task.durationMinutes} min</span><span className="task-action">{isActive?<Play size={14} fill="currentColor"/>:<ChevronRight size={16}/>}</span></button>})}</div> : <p className="empty-plan">Seu plano de hoje ainda não foi criado.</p>}
                <div className="plan-footer"><span><Check size={14}/> {completedCount} de {planItems.length} atividades concluídas</span><div className="mini-progress"><i style={{width: planItems.length ? `${(completedCount / planItems.length) * 100}%` : "0%"}} /></div></div>
              </section>

              <section className="panel insight-panel"><div className="panel-title"><span className="title-icon wave-icon"><AudioLines size={22} /></span><h2>Insight da Echoa</h2><span className="insight-spark"><Sparkles size={15}/></span></div><div className="insight-body"><EchoMascot /><div className="speech-bubble"><span className="bubble-label">{data.isDemo ? "UMA DICA PRA VOCÊ" : "SUGESTÃO DE PRÁTICA"}</span><p>{data.isDemo ? <>Gabriel, seu <b>listening</b> subiu essa semana. Bora praticar o passado hoje?</> : <>Vamos reforçar <b>{weakestSkill?.skill ?? "suas competências"}</b> na próxima atividade?</>}</p><span className="bubble-tail" /></div></div><Link className="primary-button" href="/tutor">Conversar agora <ArrowRight size={17}/></Link></section>
            </div>
          </div>

          <aside className="right-column">
            <section className="panel proficiency-panel"><div className="panel-title"><span className="title-icon cyan"><ChartNoAxesColumnIncreasing size={20}/></span><h2>Fluência atual</h2><button className="info-button" aria-label="Sobre a fluência">i</button></div><div className="score-line"><strong>{formatScore(data.fluencyScore)}</strong><span className="score-denom">/10</span><div className="level-badge"><b>{data.isDemo ? "B1" : "—"}</b><span>{data.isDemo ? "Intermediário" : "Sem classificação"}</span></div></div><div className="score-track"><div style={{width:`${scorePercent}%`}}/><span className="track-marker" style={{left:`${scorePercent}%`}} /></div><div className="score-next"><span>{data.fluencyScore === null ? "Aguardando avaliação" : data.isDemo ? "Estimativa de demonstração" : "Estimativa registrada"}</span><span>Próximo: <b>{data.fluencyScore === null ? "—" : formatScore(Math.min(10, data.fluencyScore + 0.1))}</b></span></div></section>

            <section className="panel skills-panel"><div className="panel-title"><span className="title-icon cyan"><Sparkles size={20}/></span><h2>Competências</h2><Link className="skills-more" href="/evolucao" aria-label="Ver evolução"><ArrowRight size={16}/></Link></div><div className="skills-list">{data.competencies.map(({skill,value})=>{const Icon=skillIcons[skill];const fill=value===null?0:Math.max(0,Math.min(10,Math.ceil(value)));return <div className="skill-row" key={skill}><Icon className="skill-icon" size={20}/><span className="skill-name">{skill}</span><div className="skill-meter" aria-label={`${skill}: ${formatScore(value)} de 10`}>{Array.from({length:10},(_,i)=><i className={i<fill?"filled":""} key={i}/>)}</div><strong className="skill-value">{formatScore(value)}</strong></div>})}</div><div className="skills-note"><span className="note-line"/> Valores do histórico de aprendizagem</div></section>

            {data.isDemo && <section className="streak-card"><div className="streak-flame"><Flame size={20} fill="currentColor"/></div><div><strong>12 dias em sequência!</strong><span>Você está criando um ótimo hábito.</span></div><Lightbulb size={18} className="streak-light"/></section>}
          </aside>
        </div>
        <footer className="page-footer"><span>ECH⟡A · SUA JORNADA, NO SEU RITMO</span><span>FEITO PARA APRENDER DE VERDADE <span className="footer-heart">♥</span></span></footer>
      </section>
    </main>
  );
}
