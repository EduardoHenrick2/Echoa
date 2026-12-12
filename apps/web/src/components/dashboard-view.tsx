"use client";

import Link from "next/link";
import Image from "next/image";
import { EchoaBrand } from "@/components/echoa-brand";
import { EchoaMascot } from "@/components/echoa-mascot";
import styles from "./dashboard-journey.module.css";
import {
  ArrowRight, AudioLines, BookOpen, CalendarDays, Check, ChevronDown,
  Flame, Headphones, House, Layers3, Lock,
  MessageCircle, Pencil, Play, Sparkles, Trophy, ChartNoAxesColumnIncreasing,
} from "lucide-react";
import { planActivityHref, planStatusLabel, type DashboardData, type DashboardPlanItem, type SkillName } from "@/lib/dashboard";
import { useUiLanguage, useUiText } from "@/lib/ui-language-provider";
import type { UiDictionary, UiValues } from "@/lib/ui-language";

const ENGLISH: UiDictionary = {
  "Início": "Home", "Lições": "Lessons", "Músicas": "Music", "Tutor IA": "AI Tutor",
  "Vocabulário": "Vocabulary", "Evolução": "Progress", "Conquistas": "Achievements", "Metas": "Goals", "Agenda": "Agenda",
  "Música": "Music", "Tutor": "Tutor", "Palavras": "Words", "Prêmios": "Awards",
  "Navegação principal": "Main navigation", "Echoa início": "Echoa home", "Perfil de {name}": "{name}'s profile",
  "aprendiz": "learner", "dia": "day", "dias": "days", "de estudo em sequência": " of study in a row",
  "Nível {level}": "Level {level}", "Seu marco aparecerá após a primeira avaliação geral.": "Your milestone will appear after your first overall assessment.",
  "Marcos ilustrativos da jornada": "Illustrative journey milestones", "Marco ilustrativo concluído": "Illustrative milestone completed",
  "Marco ilustrativo atual": "Illustrative current milestone", "Marco ilustrativo bloqueado": "Illustrative milestone locked",
  "Marco atual na escala de fluência": "Current milestone on the fluency scale", "{score} de 10": "{score} out of 10",
  "Fluência atual": "Current fluency", "Aguardando avaliação geral.": "Waiting for an overall assessment.",
  "Exemplo CEFR": "CEFR example", "Estimativa atual de fluência": "Current fluency estimate",
  "Estimativa de demonstração": "Demo estimate", "Estimativa geral": "Overall estimate", "Confiança: {value}": "Confidence: {value}",
  "Retomar {title}, {detail}, {minutes} minutos, {status}": "Resume {title}, {detail}, {minutes} minutes, {status}",
  "Iniciar {title}, {detail}, {minutes} minutos, {status}": "Start {title}, {detail}, {minutes} minutes, {status}",
  "Disponível": "Available", "Em andamento": "In progress", "Concluída": "Completed", "Pendente": "Pending",
  "Escuta": "Listening", "Conversação": "Conversation", "Revisão": "Review", "Compreensão": "Comprehension", "Exercício": "Exercise",
  "Gramática": "Grammar", "Leitura": "Reading", "Escrita": "Writing", "Prática de fala": "Speaking practice",
  "Uma frase sobre ontem": "A sentence about yesterday", "Um filme na noite anterior": "A movie the night before", "Uma mudança de rotina": "A change in routine",
  "Um passeio à beira do rio": "A walk by the river", "Uma visita ao mercado": "A visit to the market", "Uma tarde na biblioteca": "An afternoon at the library",
  "Palavras de viagem": "Travel words", "Previsão do tempo": "Weather forecast", "Pedir algo emprestado": "Borrowing something", "Passado simples": "Simple Past",
  "Present perfect": "Present Perfect", "Primeiro condicional": "First Conditional", "Pedir um café": "Ordering coffee", "Encontro na estação": "Meeting at the station",
  "Mudança no horário": "A schedule change", "Pedir informações na rua": "Asking for directions", "Fazer um pedido no café": "Ordering at a café", "Remarcar um compromisso": "Rescheduling an appointment",
  "Aviso da biblioteca": "Library announcement",
  "Escolha uma lição para começar a praticar.": "Choose a lesson to start practicing.",
  "Conte ao tutor, em inglês, o que você fez ontem.": "Tell the tutor in English what you did yesterday.",
  "Seu próximo passo é {title} · {detail}.": "Your next step is {title} · {detail}.",
  "Você concluiu o plano de hoje. Que tal usar o que aprendeu em uma conversa?": "You completed today's plan. How about using what you learned in a conversation?",
  "OLÁ, {name}": "HELLO, {name}",
  "PRÉVIA ILUSTRATIVA": "ILLUSTRATIVE PREVIEW", "CONTA DE DEMONSTRAÇÃO": "DEMO ACCOUNT", "Continue": "Keep", "evoluindo": "learning",
  "Veja seu plano de hoje e acompanhe sua prática.": "See today's plan and track your practice.", "Sua jornada": "Your journey", "Inglês": "English",
  "Plano de hoje": "Today's plan", "Seu plano de hoje ainda não foi criado.": "Your plan for today has not been created yet.",
  "{completed} de {total} atividades concluídas": "{completed} of {total} activities completed", "Insight da Echoa": "Echoa's insight",
  "Conversar agora": "Chat now", "Ver evolução": "View progress", "Competências": "Skills", "Sem estimativa": "No estimate",
  "Competências de demonstração": "Demo skills", "Estimativas por competência": "Estimates by skill",
  "ECH⟡A · SUA JORNADA, NO SEU RITMO": "ECH⟡A · YOUR JOURNEY, AT YOUR PACE", "FEITO PARA APRENDER DE VERDADE": "MADE FOR REAL LEARNING",
};

type Translate = (source: string, values?: UiValues) => string;

const navigation = [
  { label: "Início", href: "#inicio", icon: House },
  { label: "Lições", href: "/licoes", icon: BookOpen },
  { label: "Músicas", href: "/musicas", icon: AudioLines },
  { label: "Tutor IA", href: "/tutor", icon: MessageCircle },
  { label: "Vocabulário", href: "/vocabulario", icon: Layers3 },
  { label: "Evolução", href: "/evolucao", icon: ChartNoAxesColumnIncreasing },
  { label: "Conquistas", href: "/conquistas", icon: Trophy },
  { label: "Metas", href: "/metas", icon: CalendarDays },
  { label: "Agenda", href: "/agenda", icon: CalendarDays },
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

function NavigationLabel({ label, t }: { label: string; t: Translate }) {
  return <><span className="nav-label-full">{t(label)}</span><span className="nav-label-mobile" aria-hidden="true">{t(mobileNavigationLabels[label] ?? label)}</span></>;
}

const skillIcons: Record<SkillName, typeof Headphones> = {
  Listening: Headphones,
  Speaking: MessageCircle,
  Reading: BookOpen,
  Writing: Pencil,
  Grammar: Layers3,
  Vocabulary: Sparkles,
};

function formatScore(value: number | null, language: "pt-BR" | "en-US") {
  return value === null ? "—" : value.toLocaleString(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

const journeyStops = [
  { value: 0, x: 120, y: 174 },
  { value: 3.3, x: 365, y: 193 },
  { value: 6.7, x: 650, y: 160 },
  { value: 10, x: 860, y: 116 },
];

const previewJourneySteps = [
  { value: 5, left: 15, top: 58, state: "completed" },
  { value: 5.1, left: 37, top: 70, state: "current" },
  { value: 5.2, left: 62, top: 59, state: "locked" },
  { value: 5.3, left: 84, top: 47, state: "locked" },
] as const;

function journeyPoint(score: number) {
  const bounded = Math.max(0, Math.min(10, score));
  const nextIndex = journeyStops.findIndex(stop => stop.value >= bounded);
  const next = journeyStops[Math.max(1, nextIndex)];
  const previous = journeyStops[Math.max(0, nextIndex - 1)];
  const progress = (bounded - previous.value) / (next.value - previous.value);
  return {
    x: previous.x + (next.x - previous.x) * progress,
    y: previous.y + (next.y - previous.y) * progress,
  };
}

function PlanRow({ task, index, t }: { task: DashboardPlanItem; index: number; t: Translate }) {
  const isNext = task.status === "Available" || task.status === "InProgress";
  const isDone = task.status === "Completed";
  const href = planActivityHref(task);
  const status = t(planStatusLabel(task.status));
  const classes = `plan-row ${isNext ? "task-active" : ""} ${isDone ? "task-done" : ""}`;
  const content = (
    <>
      <span className="task-number" aria-hidden="true">{isDone ? <Check size={13} /> : `0${index + 1}`}</span>
      <span className="task-copy"><strong>{t(task.title)}</strong><span>· {t(task.detail)}</span></span>
      <span className="task-time">{task.durationMinutes} min</span>
      <span className="task-status">{status}</span>
      {href && <span className="task-action" aria-hidden="true"><Play size={14} fill="currentColor" /></span>}
    </>
  );
  if (!href) return <div className={classes}>{content}</div>;

  return (
    <Link href={href} className={classes}>
      {content}
    </Link>
  );
}

function JourneyMap({ score, preview, language, t }: { score: number | null; preview: boolean; language: "pt-BR" | "en-US"; t: Translate }) {
  const point = score === null ? null : journeyPoint(score);
  return (
    <div className="journey-map">
      <Image className="journey-art" src="/art/journey-islands.svg" alt="" fill sizes="(max-width: 720px) 100vw, 60vw" loading="eager" />
      <svg className="route" viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true">
        <path d="M120 174 C205 168 280 183 365 193 S560 171 650 160 S790 126 860 116" />
      </svg>
      {score === null ? (
        <p className={styles.waiting}>{t("Seu marco aparecerá após a primeira avaliação geral.")}</p>
      ) : preview ? (
        <ol className={styles.exampleStops} aria-label={t("Marcos ilustrativos da jornada")}>
          {previewJourneySteps.map(step => <li key={step.value} className={step.state === "current" ? styles.currentStep : step.state === "locked" ? styles.lockedStep : undefined}
            style={{ left: `${step.left}%`, top: `${step.top}%` }} aria-current={step.state === "current" ? "step" : undefined}
            aria-label={`${t(step.state === "completed" ? "Marco ilustrativo concluído" : step.state === "current" ? "Marco ilustrativo atual" : "Marco ilustrativo bloqueado")}: ${formatScore(step.value, language)}`}>
            {formatScore(step.value, language)}{step.state === "locked" && <Lock size={11} aria-hidden="true" />}
          </li>)}
        </ol>
      ) : (
        <div className={styles.currentMarker} style={{ left: `${point!.x / 10}%`, top: `${point!.y / 3}%` }}
          role="meter" aria-label={t("Marco atual na escala de fluência")} aria-valuemin={0} aria-valuemax={10}
          aria-valuenow={score} aria-valuetext={t("{score} de 10", { score: formatScore(score, language) })}>
          {formatScore(score, language)}
        </div>
      )}
    </div>
  );
}

function ProficiencyPanel({ score, confidence, isDemo, preview, language, t }: {
  score: number | null;
  confidence: number | null;
  isDemo: boolean;
  preview: boolean;
  language: "pt-BR" | "en-US";
  t: Translate;
}) {
  const confidenceFormat = new Intl.NumberFormat(language, { style: "percent" });
  return (
    <section className="panel proficiency-panel" aria-labelledby="dashboard-fluency">
      <div className="panel-title">
        <span className="title-icon cyan"><ChartNoAxesColumnIncreasing size={20} aria-hidden="true" /></span>
        <h2 id="dashboard-fluency">{t("Fluência atual")}</h2>
      </div>
      {score === null ? <p className={styles.fluencyStatus}>{t("Aguardando avaliação geral.")}</p> : (
        <>
          <div className="score-line">
            <strong>{formatScore(score, language)}</strong><span className="score-denom">/10</span>
            {preview && <div className="level-badge"><b>B1</b><span>{t("Exemplo CEFR")}</span></div>}
          </div>
          <div className="score-track" role="meter" aria-label={t("Estimativa atual de fluência")} aria-valuemin={0}
            aria-valuemax={10} aria-valuenow={score} aria-valuetext={t("{score} de 10", { score: formatScore(score, language) })}>
            <div aria-hidden="true" style={{ width: `${score * 10}%` }} />
          </div>
          <p className={styles.fluencyStatus}>
            <span>{t(isDemo ? "Estimativa de demonstração" : "Estimativa geral")}</span>
            {confidence !== null && <span>{t("Confiança: {value}", { value: confidenceFormat.format(confidence) })}</span>}
          </p>
        </>
      )}
    </section>
  );
}

export default function DashboardView({ data, preview = false }: { data: DashboardData; preview?: boolean }) {
  const { language } = useUiLanguage();
  const t = useUiText(ENGLISH);
  const planItems = preview ? data.dailyPlan : data.dailyPlan.filter(item => item.activityCode !== null);
  const completedCount = planItems.filter((item) => item.status === "Completed").length;
  const totalMinutes = planItems.reduce((total, item) => total + item.durationMinutes, 0);
  const nextActivity = planItems.find(item => planActivityHref(item) !== null);
  const streak = `${data.streakDays} ${t(data.streakDays === 1 ? "dia" : "dias")}`;
  let insight = t("Escolha uma lição para começar a praticar.");
  if (preview) insight = t("Conte ao tutor, em inglês, o que você fez ontem.");
  else if (nextActivity) insight = t("Seu próximo passo é {title} · {detail}.", { title: t(nextActivity.title).toLocaleLowerCase(language), detail: t(nextActivity.detail).toLocaleLowerCase(language) });
  else if (completedCount > 0 && completedCount === planItems.length) insight = t("Você concluiu o plano de hoje. Que tal usar o que aprendeu em uma conversa?");

  return (
    <main className="app-shell">
      <header className="topbar">
        <EchoaBrand href="#inicio" ariaLabel={t("Echoa início")} />
        <div className="topbar-divider" />
        <div className="top-stats"><div className="top-stat streak"><Flame aria-hidden="true" /><strong>{streak}<span className="sr-only">{t("de estudo em sequência")}</span></strong></div><div className="top-stat xp"><span className="xp-gem" aria-hidden="true">✣</span><strong>{data.totalXp.toLocaleString(language)} XP</strong></div><div className="top-stat level"><strong>{t("Nível {level}", { level: data.gameLevel })}</strong></div></div>
        <Link href="/perfil" className="profile-button" aria-label={t("Perfil de {name}", { name: data.learner.displayName || t("aprendiz") })}><span>{(data.learner.displayName || "E").charAt(0).toLocaleUpperCase(language)}</span><ChevronDown size={17} /></Link>
      </header>

      <aside className="sidebar">
        <nav aria-label={t("Navegação principal")}>
          {navigation.map(({ label, href, icon: Icon }) => {
            const isHome = href === "#inicio";
            const mobileLabel = t(mobileNavigationLabels[label] ?? label);
            return (
              <Link key={href} href={href} aria-label={mobileLabel === t(label) ? t(label) : `${mobileLabel}, ${t(label)}`} aria-current={isHome ? "page" : undefined}
                className={isHome ? "nav-item selected" : "nav-item"}>
                <Icon size={22} strokeWidth={2.1} aria-hidden="true" />
                <NavigationLabel label={label} t={t} />
                {isHome && <span className="nav-current" aria-hidden="true" />}
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-art" aria-hidden="true"><span>◢</span><span>◢</span><span>▰</span></div>
      </aside>

      <section className="dashboard" id="inicio">
        <div className="dashboard-heading"><div><div className="eyebrow"><span className="eyebrow-dot" /> {t("OLÁ, {name}", { name: (data.learner.displayName || t("aprendiz")).toLocaleUpperCase(language) })} {data.isDemo && <span className="demo-badge">{t(preview ? "PRÉVIA ILUSTRATIVA" : "CONTA DE DEMONSTRAÇÃO")}</span>}</div><h1>{t("Continue")} <span>{t("evoluindo")}</span></h1><p>{t("Veja seu plano de hoje e acompanhe sua prática.")}</p></div><div className="heading-spark" aria-hidden="true">✦</div></div>

        <div className="dashboard-grid">
          <div className="left-column">
            <section className="panel journey-panel"><div className="panel-title"><span className="title-icon cyan"><AudioLines size={21} /></span><h2>{t("Sua jornada")}</h2><span className="journey-caption">{t("Inglês")}</span></div><JourneyMap score={data.fluencyScore} preview={preview} language={language} t={t} /></section>

            <div className="lower-grid">
              <section className="panel plan-panel"><div className="panel-title"><span className="title-icon cyan"><CalendarDays size={20} /></span><h2>{t("Plano de hoje")}</h2><span className="plan-total">≈ {totalMinutes} min</span></div>
                {planItems.length > 0 ? (
                  <div className="plan-list">{planItems.map((task, index) => <PlanRow key={task.id} task={task} index={index} t={t} />)}</div>
                ) : <p className="empty-plan">{t("Seu plano de hoje ainda não foi criado.")}</p>}
                <div className="plan-footer"><span><Check size={14}/> {t("{completed} de {total} atividades concluídas", { completed: completedCount, total: planItems.length })}</span><div className="mini-progress"><i style={{width: planItems.length ? `${(completedCount / planItems.length) * 100}%` : "0%"}} /></div></div>
              </section>

              <section className="panel insight-panel"><div className="panel-title"><span className="title-icon wave-icon"><AudioLines size={22} /></span><h2>{t("Insight da Echoa")}</h2><span className="insight-spark"><Sparkles size={15}/></span></div><div className="insight-body"><EchoaMascot /><div className="speech-bubble"><p>{insight}</p><span className="bubble-tail" /></div></div><Link className="primary-button" href="/tutor">{t("Conversar agora")} <ArrowRight size={17}/></Link></section>
            </div>
          </div>

          <aside className="right-column">
            <ProficiencyPanel score={data.fluencyScore} confidence={data.fluencyConfidence} isDemo={data.isDemo} preview={preview} language={language} t={t} />

            <section className="panel skills-panel" aria-labelledby="dashboard-skills">
              <div className="panel-title">
                <span className="title-icon cyan"><Sparkles size={20} aria-hidden="true" /></span>
                <h2 id="dashboard-skills">{t("Competências")}</h2>
                <Link className="skills-more" href="/evolucao" aria-label={t("Ver evolução")}><ArrowRight size={16} /></Link>
              </div>
              <div className="skills-list">
                {data.competencies.map(({ skill, value }) => {
                  const Icon = skillIcons[skill];
                  const filledSegments = value === null ? 0 : Math.ceil(value);
                  return (
                    <div className="skill-row" key={skill}>
                      <Icon className="skill-icon" size={20} aria-hidden="true" />
                      <span className="skill-name">{t(skill)}</span>
                      <div className="skill-meter" aria-hidden="true">
                        {Array.from({ length: 10 }, (_, i) => <i className={i < filledSegments ? "filled" : undefined} key={i} />)}
                      </div>
                      <strong className="skill-value">
                        {value === null ? <><span aria-hidden="true">—</span><span className="sr-only">{t("Sem estimativa")}</span></> : formatScore(value, language)}
                      </strong>
                    </div>
                  );
                })}
              </div>
              <p className="skills-note"><span className="note-line" aria-hidden="true" />
                {t(data.isDemo ? "Competências de demonstração" : "Estimativas por competência")}
              </p>
            </section>

          </aside>
        </div>
        <footer className="page-footer"><span>{t("ECH⟡A · SUA JORNADA, NO SEU RITMO")}</span><span>{t("FEITO PARA APRENDER DE VERDADE")} <span className="footer-heart">♥</span></span></footer>
      </section>
    </main>
  );
}
