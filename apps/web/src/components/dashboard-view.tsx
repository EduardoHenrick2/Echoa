import Link from "next/link";
import Image from "next/image";
import { EchoaBrand } from "@/components/echoa-brand";
import styles from "./dashboard-journey.module.css";
import {
  ArrowRight, AudioLines, BookOpen, CalendarDays, Check, ChevronDown,
  Flame, Headphones, House, Layers3,
  MessageCircle, Pencil, Play, Sparkles, Trophy, ChartNoAxesColumnIncreasing,
} from "lucide-react";
import { planActivityHref, planStatusLabel, type DashboardData, type DashboardPlanItem, type SkillName } from "@/lib/dashboard";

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

function formatScore(value: number | null) {
  return value === null ? "—" : value.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

const confidenceFormat = new Intl.NumberFormat("pt-BR", { style: "percent" });

function PlanRow({ task, index }: { task: DashboardPlanItem; index: number }) {
  const isNext = task.status === "Available" || task.status === "InProgress";
  const isDone = task.status === "Completed";
  const href = planActivityHref(task);
  const status = planStatusLabel(task.status);
  const classes = `plan-row ${isNext ? "task-active" : ""} ${isDone ? "task-done" : ""}`;
  const content = (
    <>
      <span className="task-number" aria-hidden="true">{isDone ? <Check size={13} /> : `0${index + 1}`}</span>
      <span className="task-copy"><strong>{task.title}</strong><span>· {task.detail}</span></span>
      <span className="task-time">{task.durationMinutes} min</span>
      <span className="task-status">{status}</span>
      {href && <span className="task-action" aria-hidden="true"><Play size={14} fill="currentColor" /></span>}
    </>
  );
  if (!href) return <div className={classes}>{content}</div>;

  return (
    <Link href={href} className={classes}
      aria-label={`${task.status === "InProgress" ? "Retomar" : "Iniciar"} ${task.title}, ${task.detail}, ${task.durationMinutes} minutos, ${status}`}>
      {content}
    </Link>
  );
}

function JourneyMap({ score, preview }: { score: number | null; preview: boolean }) {
  return (
    <div className="journey-map">
      <Image className="journey-art" src="/art/journey-islands.svg" alt="" fill sizes="(max-width: 720px) 100vw, 60vw" loading="eager" />
      {score === null ? (
        <p className={styles.waiting}>Seu marco aparecerá após a primeira avaliação geral.</p>
      ) : preview ? (
        <>
          <svg className="route" viewBox="0 0 820 250" preserveAspectRatio="none" aria-hidden="true">
            <path d="M90 174 C160 182 170 192 232 176 S320 166 372 176 S445 183 494 166 S579 148 632 149 S708 125 746 119" />
          </svg>
          <div className={styles.example}>
            <span>Exemplo de evolução</span>
            <ol>
              {[5, 5.1, 5.2, 5.3].map(step => <li key={step} data-current={step === score || undefined}>{formatScore(step)}</li>)}
            </ol>
          </div>
        </>
      ) : (
        <div className={styles.scale} role="meter" aria-label="Marco atual na escala de fluência"
          aria-valuemin={0} aria-valuemax={10} aria-valuenow={score} aria-valuetext={`${formatScore(score)} de 10`}>
          <div className={styles.rail} aria-hidden="true">
            <div className={styles.fill} style={{ width: `${score * 10}%` }} />
            <strong className={styles.marker} style={{ left: `${score * 10}%` }}>{formatScore(score)}</strong>
          </div>
          <div className={styles.endpoints} aria-hidden="true"><span>0</span><span>10</span></div>
        </div>
      )}
    </div>
  );
}

function ProficiencyPanel({ score, confidence, isDemo, preview }: {
  score: number | null;
  confidence: number | null;
  isDemo: boolean;
  preview: boolean;
}) {
  return (
    <section className="panel proficiency-panel" aria-labelledby="dashboard-fluency">
      <div className="panel-title">
        <span className="title-icon cyan"><ChartNoAxesColumnIncreasing size={20} aria-hidden="true" /></span>
        <h2 id="dashboard-fluency">Fluência atual</h2>
      </div>
      {score === null ? <p className={styles.fluencyStatus}>Aguardando avaliação geral.</p> : (
        <>
          <div className="score-line">
            <strong>{formatScore(score)}</strong><span className="score-denom">/10</span>
            {preview && <div className="level-badge"><b>B1</b><span>Exemplo CEFR</span></div>}
          </div>
          <div className="score-track" aria-hidden="true"><div style={{ width: `${score * 10}%` }} /></div>
          <p className={styles.fluencyStatus}>
            <span>{isDemo ? "Estimativa de demonstração" : "Estimativa geral"}</span>
            {confidence !== null && <span>Confiança: {confidenceFormat.format(confidence)}</span>}
          </p>
        </>
      )}
    </section>
  );
}

function EchoMascot() {
  return <div className="mascot" aria-hidden="true"><span className="mascot-wave">♪</span><span className="mascot-eyes">● ●</span><span className="mascot-mouth">⌣</span><i /></div>;
}

export default function DashboardView({ data, preview = false }: { data: DashboardData; preview?: boolean }) {
  const planItems = preview ? data.dailyPlan : data.dailyPlan.filter(item => item.activityCode !== null);
  const completedCount = planItems.filter((item) => item.status === "Completed").length;
  const totalMinutes = planItems.reduce((total, item) => total + item.durationMinutes, 0);
  const nextActivity = planItems.find(item => planActivityHref(item) !== null);
  const streak = `${data.streakDays} ${data.streakDays === 1 ? "dia" : "dias"}`;
  let insight = "Escolha uma lição para começar a praticar.";
  if (preview) insight = "Conte ao tutor, em inglês, o que você fez ontem.";
  else if (nextActivity) insight = `Seu próximo passo é ${nextActivity.title.toLocaleLowerCase("pt-BR")} · ${nextActivity.detail.toLocaleLowerCase("pt-BR")}.`;
  else if (completedCount > 0 && completedCount === planItems.length) insight = "Você concluiu o plano de hoje. Que tal usar o que aprendeu em uma conversa?";

  return (
    <main className="app-shell">
      <header className="topbar">
        <EchoaBrand href="#inicio" ariaLabel="Echoa início" />
        <div className="topbar-divider" />
        <div className="top-stats"><div className="top-stat streak"><Flame aria-hidden="true" /><strong>{streak}<span className="sr-only"> de estudo em sequência</span></strong></div><div className="top-stat xp"><span className="xp-gem" aria-hidden="true">✣</span><strong>{data.totalXp.toLocaleString("pt-BR")} XP</strong></div><div className="top-stat level"><strong>Nível {data.gameLevel}</strong></div></div>
        <Link href="/perfil" className="profile-button" aria-label={`Perfil de ${data.learner.displayName || "aprendiz"}`}><span>{(data.learner.displayName || "E").charAt(0).toUpperCase()}</span><ChevronDown size={17} /></Link>
      </header>

      <aside className="sidebar">
        <nav aria-label="Navegação principal">
          {navigation.map(({ label, href, icon: Icon }) => {
            const isHome = href === "#inicio";
            return (
              <Link key={href} href={href} aria-label={label} aria-current={isHome ? "page" : undefined}
                className={isHome ? "nav-item selected" : "nav-item"}>
                <Icon size={22} strokeWidth={2.1} aria-hidden="true" />
                <NavigationLabel label={label} />
                {isHome && <span className="nav-current" aria-hidden="true" />}
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-art" aria-hidden="true"><span>◢</span><span>◢</span><span>▰</span></div>
      </aside>

      <section className="dashboard" id="inicio">
        <div className="dashboard-heading"><div><div className="eyebrow"><span className="eyebrow-dot" /> OLÁ, {(data.learner.displayName || "APRENDIZ").toLocaleUpperCase("pt-BR")} {data.isDemo && <span className="demo-badge">{preview ? "PRÉVIA ILUSTRATIVA" : "CONTA DE DEMONSTRAÇÃO"}</span>}</div><h1>Continue <span>evoluindo</span></h1><p>Veja seu plano de hoje e acompanhe sua prática.</p></div><div className="heading-spark" aria-hidden="true">✦</div></div>

        <div className="dashboard-grid">
          <div className="left-column">
            <section className="panel journey-panel"><div className="panel-title"><span className="title-icon cyan"><AudioLines size={21} /></span><h2>Sua jornada</h2><span className="journey-caption">Inglês</span></div><JourneyMap score={data.fluencyScore} preview={preview} /></section>

            <div className="lower-grid">
              <section className="panel plan-panel"><div className="panel-title"><span className="title-icon cyan"><CalendarDays size={20} /></span><h2>Plano de hoje</h2><span className="plan-total">≈ {totalMinutes} min</span></div>
                {planItems.length > 0 ? (
                  <div className="plan-list">{planItems.map((task, index) => <PlanRow key={task.id} task={task} index={index} />)}</div>
                ) : <p className="empty-plan">Seu plano de hoje ainda não foi criado.</p>}
                <div className="plan-footer"><span><Check size={14}/> {completedCount} de {planItems.length} atividades concluídas</span><div className="mini-progress"><i style={{width: planItems.length ? `${(completedCount / planItems.length) * 100}%` : "0%"}} /></div></div>
              </section>

              <section className="panel insight-panel"><div className="panel-title"><span className="title-icon wave-icon"><AudioLines size={22} /></span><h2>Insight da Echoa</h2><span className="insight-spark"><Sparkles size={15}/></span></div><div className="insight-body"><EchoMascot /><div className="speech-bubble"><p>{insight}</p><span className="bubble-tail" /></div></div><Link className="primary-button" href="/tutor">Conversar agora <ArrowRight size={17}/></Link></section>
            </div>
          </div>

          <aside className="right-column">
            <ProficiencyPanel score={data.fluencyScore} confidence={data.fluencyConfidence} isDemo={data.isDemo} preview={preview} />

            <section className="panel skills-panel" aria-labelledby="dashboard-skills">
              <div className="panel-title">
                <span className="title-icon cyan"><Sparkles size={20} aria-hidden="true" /></span>
                <h2 id="dashboard-skills">Competências</h2>
                <Link className="skills-more" href="/evolucao" aria-label="Ver evolução"><ArrowRight size={16} /></Link>
              </div>
              <div className="skills-list">
                {data.competencies.map(({ skill, value }) => {
                  const Icon = skillIcons[skill];
                  const filledSegments = value === null ? 0 : Math.ceil(value);
                  return (
                    <div className="skill-row" key={skill}>
                      <Icon className="skill-icon" size={20} aria-hidden="true" />
                      <span className="skill-name">{skill}</span>
                      <div className="skill-meter" aria-hidden="true">
                        {Array.from({ length: 10 }, (_, i) => <i className={i < filledSegments ? "filled" : undefined} key={i} />)}
                      </div>
                      <strong className="skill-value">
                        {value === null ? <><span aria-hidden="true">—</span><span className="sr-only">Sem estimativa</span></> : formatScore(value)}
                      </strong>
                    </div>
                  );
                })}
              </div>
              <p className="skills-note"><span className="note-line" aria-hidden="true" />
                {data.isDemo ? "Competências de demonstração" : "Estimativas por competência"}
              </p>
            </section>

          </aside>
        </div>
        <footer className="page-footer"><span>ECH⟡A · SUA JORNADA, NO SEU RITMO</span><span>FEITO PARA APRENDER DE VERDADE <span className="footer-heart">♥</span></span></footer>
      </section>
    </main>
  );
}
