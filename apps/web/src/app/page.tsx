"use client";

import { useState } from "react";
import {
  ArrowRight, AudioLines, BookOpen, CalendarDays, Check, ChevronDown,
  ChevronRight, Flame, Headphones, House, Layers3, Lightbulb, LockKeyhole,
  MessageCircle, Mic2, Pencil, Play, Sparkles, Trophy, ChartNoAxesColumnIncreasing,
} from "lucide-react";

const navigation = [
  { label: "Início", icon: House }, { label: "Lições", icon: BookOpen },
  { label: "Músicas", icon: AudioLines }, { label: "Tutor IA", icon: MessageCircle },
  { label: "Vocabulário", icon: Layers3 }, { label: "Evolução", icon: ChartNoAxesColumnIncreasing },
  { label: "Conquistas", icon: Trophy }, { label: "Agenda", icon: CalendarDays },
];

const skills = [
  { label: "Listening", value: "6,4", fill: 8, icon: Headphones },
  { label: "Speaking", value: "5,2", fill: 5, icon: MessageCircle },
  { label: "Reading", value: "6,3", fill: 8, icon: BookOpen },
  { label: "Writing", value: "5,1", fill: 5, icon: Pencil },
  { label: "Grammar", value: "5,5", fill: 6, icon: Layers3 },
  { label: "Vocabulary", value: "6,1", fill: 7, icon: Sparkles },
];

const plan = [
  { title: "Conversação", detail: "Simple Past", time: "10 min", icon: Mic2 },
  { title: "Vocabulário", detail: "Revisão", time: "10 min", icon: Layers3 },
  { title: "Gramática", detail: "Passado Simples", time: "20 min", icon: BookOpen },
  { title: "Leitura", detail: "Compreensão", time: "15 min", icon: BookOpen },
  { title: "Exercício", detail: "Fixação", time: "5 min", icon: Check },
];

function JourneyMap() {
  return (
    <div className="journey-map" aria-label="Jornada de inglês: etapa 5.1 atual, próxima etapa 5.2">
      <div className="map-sky"><i /><i /><i /><i /></div>
      <div className="island island-one"><span className="tree">♣</span><span className="flag">⚑</span></div>
      <div className="island island-two"><span className="tree">♣</span><span className="hero">🧑🏻‍🎓</span></div>
      <div className="island island-three"><span className="tree">♣</span><span className="lock"><LockKeyhole size={25} /></span></div>
      <div className="island island-four"><span className="castle">🏰</span><span className="lock"><LockKeyhole size={24} /></span></div>
      <svg className="route" viewBox="0 0 820 250" preserveAspectRatio="none" aria-hidden="true">
        <path d="M90 174 C160 182 170 192 232 176 S320 166 372 176 S445 183 494 166 S579 148 632 149 S708 125 746 119" />
      </svg>
      <div className="map-node node-one">5.0</div><div className="map-node node-two">5.1<span className="you-pin">você</span></div>
      <div className="map-node node-three">5.2</div><div className="map-node node-four">5.3</div>
      <span className="map-spark">✦</span>
    </div>
  );
}

function EchoMascot() {
  return <div className="mascot" aria-hidden="true"><span className="mascot-wave">♪</span><span className="mascot-eyes">● ●</span><span className="mascot-mouth">⌣</span><i /></div>;
}

export default function Home() {
  const [activeNav, setActiveNav] = useState("Início");
  const [activeTask, setActiveTask] = useState(0);
  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#inicio" aria-label="Echoa início"><span className="brand-mark"><b>E</b><AudioLines size={20} strokeWidth={2.8} /></span><span>Echoa</span></a>
        <div className="topbar-divider" />
        <div className="top-stats"><div className="top-stat streak"><Flame /><strong>12 dias</strong></div><div className="top-stat xp"><span className="xp-gem">✣</span><strong>3.420 XP</strong></div><div className="top-stat level"><strong>Nível 14</strong></div></div>
        <button className="profile-button" aria-label="Abrir perfil de Gabriel"><span>G</span><ChevronDown size={17} /></button>
      </header>

      <aside className="sidebar" aria-label="Navegação principal">
        <nav>{navigation.map(({ label, icon: Icon }) => <button key={label} aria-current={activeNav === label ? "page" : undefined} className={`nav-item ${activeNav === label ? "selected" : ""}`} onClick={() => setActiveNav(label)}><Icon size={22} strokeWidth={2.1} /><span>{label}</span>{activeNav === label && <span className="nav-current" />}</button>)}</nav>
        <div className="sidebar-art" aria-hidden="true"><span>◢</span><span>◢</span><span>▰</span></div>
      </aside>

      <section className="dashboard" id="inicio">
        <div className="dashboard-heading"><div><div className="eyebrow"><span className="eyebrow-dot" /> OLÁ, GABRIEL <span className="demo-badge">DEMONSTRAÇÃO</span></div><h1>Continue <span>evoluindo</span></h1><p>Seu inglês está avançando. Veja o próximo passo da sua jornada.</p></div><div className="heading-spark">✦</div></div>

        <div className="dashboard-grid">
          <div className="left-column">
            <section className="panel journey-panel"><div className="panel-title"><span className="title-icon cyan"><AudioLines size={21} /></span><h2>Sua jornada</h2><span className="journey-caption">Inglês <span>·</span> Intermediário</span></div><JourneyMap /></section>

            <div className="lower-grid">
              <section className="panel plan-panel"><div className="panel-title"><span className="title-icon cyan"><CalendarDays size={20} /></span><h2>Plano de hoje</h2><span className="plan-total">≈ 50 min</span></div>
                <div className="plan-list">{plan.map((task, index) => {const Icon=task.icon;return <button key={task.title} aria-pressed={activeTask===index} className={`plan-row ${activeTask===index?"task-active":""} ${index<activeTask?"task-done":""}`} onClick={()=>setActiveTask(index)}><span className="task-number">{index<activeTask?<Check size={13}/>:`0${index+1}`}</span><Icon className="task-icon" size={17}/><span className="task-copy"><strong>{task.title}</strong><span>· {task.detail}</span></span><span className="task-time">≈ {task.time}</span><span className="task-action">{activeTask===index?<Play size={14} fill="currentColor"/>:<ChevronRight size={16}/>}</span></button>})}</div>
                <div className="plan-footer"><span><Check size={14}/> 0 de 5 atividades concluídas</span><div className="mini-progress"><i /></div></div>
              </section>

              <section className="panel insight-panel"><div className="panel-title"><span className="title-icon wave-icon"><AudioLines size={22} /></span><h2>Insight da Echoa</h2><span className="insight-spark"><Sparkles size={15}/></span></div><div className="insight-body"><EchoMascot /><div className="speech-bubble"><span className="bubble-label">UMA DICA PRA VOCÊ</span><p>Gabriel, seu <b>listening</b> subiu essa semana. Bora praticar o passado hoje?</p><span className="bubble-tail" /></div></div><button className="primary-button">Conversar agora <ArrowRight size={17}/></button></section>
            </div>
          </div>

          <aside className="right-column">
            <section className="panel proficiency-panel"><div className="panel-title"><span className="title-icon cyan"><ChartNoAxesColumnIncreasing size={20}/></span><h2>Fluência atual</h2><button className="info-button" aria-label="Sobre a fluência">i</button></div><div className="score-line"><strong>5,1</strong><span className="score-denom">/10</span><div className="level-badge"><b>B1</b><span>Intermediário</span></div></div><div className="score-track"><div style={{width:"51%"}}/><span className="track-marker" style={{left:"51%"}} /></div><div className="score-next"><span>Estimativa de exemplo</span><span>Próximo: <b>5,2</b></span></div></section>

            <section className="panel skills-panel"><div className="panel-title"><span className="title-icon cyan"><Sparkles size={20}/></span><h2>Competências</h2><button className="skills-more" aria-label="Ver evolução"><ArrowRight size={16}/></button></div><div className="skills-list">{skills.map(({label,value,fill,icon:Icon})=><div className="skill-row" key={label}><Icon className="skill-icon" size={20}/><span className="skill-name">{label}</span><div className="skill-meter" aria-label={`${label}: ${value} de 10`}>{Array.from({length:10},(_,i)=><i className={i<fill?"filled":""} key={i}/>)}</div><strong className="skill-value">{value}</strong></div>)}</div><div className="skills-note"><span className="note-line"/> Estimativas atualizadas após cada prática</div></section>

            <section className="streak-card"><div className="streak-flame"><Flame size={20} fill="currentColor"/></div><div><strong>12 dias em sequência!</strong><span>Você está criando um ótimo hábito.</span></div><Lightbulb size={18} className="streak-light"/></section>
          </aside>
        </div>
        <footer className="page-footer"><span>ECH⟡A · SUA JORNADA, NO SEU RITMO</span><span>FEITO PARA APRENDER DE VERDADE <span className="footer-heart">♥</span></span></footer>
      </section>
    </main>
  );
}
