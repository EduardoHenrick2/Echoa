import { echoaUpstream } from "@/lib/echoa-upstream.server";
import { Suspense } from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { EchoaBrand } from "@/components/echoa-brand";
import { planActivityHref, planStatusLabel, type DashboardPlanItem } from "@/lib/dashboard";
import styles from "./agenda.module.css";

type AgendaActivity = Pick<DashboardPlanItem, "id" | "title" | "detail" | "durationMinutes" | "activityCode" | "status">;
type StudyWeek = { today: string; days: { date: string; activities: AgendaActivity[] }[] };
type StudyWeekResult = { state: "ready"; week: StudyWeek } | { state: "signed-out" | "unavailable" };

const dayFormat = new Intl.DateTimeFormat("pt-BR", {
  weekday: "long", day: "numeric", month: "short", timeZone: "UTC",
});
const rangeFormat = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric", month: "long", timeZone: "UTC",
});

async function getStudyWeek(): Promise<StudyWeekResult> {
  const auth = (await cookies()).get("echoa.auth");
  if (!auth) return { state: "signed-out" };
  const upstream = echoaUpstream("/api/v1/study-plan/week", { cookie: `${auth.name}=${auth.value}` });
  if (!upstream) return { state: "unavailable" };

  try {
    const response = await fetch(upstream.url, {
      headers: upstream.headers,
      cache: "no-store",
      redirect: "error",
    });
    if (response.status === 401) return { state: "signed-out" };
    if (!response.ok) return { state: "unavailable" };
    return { state: "ready", week: await response.json() as StudyWeek };
  } catch {
    return { state: "unavailable" };
  }
}

function ActivityRow({ activity, isToday }: { activity: AgendaActivity; isToday: boolean }) {
  const href = isToday ? planActivityHref(activity) : null;
  const action = activity.status === "InProgress" ? "Retomar" : "Iniciar";

  return (
    <li className={styles.activity}>
      <div className={styles.activityName}>
        <strong>{activity.title}</strong>
        <span>{activity.detail}</span>
      </div>
      <div className={styles.activityMeta}>
        <span>{activity.durationMinutes} min</span>
        <span className={styles.status} data-status={activity.status}>{planStatusLabel(activity.status)}</span>
      </div>
      {href && (
        <Link href={href} className={styles.action} aria-label={`${action} ${activity.title}`}>
          {action} <ArrowRight size={16} aria-hidden="true" />
        </Link>
      )}
    </li>
  );
}

async function AgendaContent() {
  const result = await getStudyWeek();
  if (result.state !== "ready") {
    const signedOut = result.state === "signed-out";
    return (
      <section className="panel lesson-state">
        <p role={signedOut ? undefined : "alert"}>
          {signedOut ? "Entre na sua conta para ver seus planos de estudo." : "Não foi possível carregar a agenda agora."}
        </p>
        {signedOut
          ? <Link className="primary-button" href="/entrar">Entrar</Link>
          : <form action="/agenda"><button type="submit" className="primary-button">Tentar novamente</button></form>}
      </section>
    );
  }

  const { today, days } = result.week;
  return (
    <>
      <p className={styles.weekRange}>
        {rangeFormat.formatRange(new Date(days[0].date), new Date(days[6].date))} (UTC)
      </p>
      <div className={styles.days}>
        {days.map(({ date, activities }) => {
          const isToday = date === today;
          const headingId = `study-day-${date}`;
          const completed = activities.filter(activity => activity.status === "Completed").length;
          return (
            <section className={`panel ${styles.day}`} data-today={isToday || undefined} key={date} aria-labelledby={headingId}>
              <div className={styles.dayHeading}>
                {isToday && <span className={styles.today}>Hoje</span>}
                <h2 id={headingId}><time dateTime={date} aria-current={isToday ? "date" : undefined}>{dayFormat.format(new Date(date))}</time></h2>
                {activities.length > 0 && <p>{completed} de {activities.length} concluídas</p>}
              </div>
              {activities.length > 0 ? (
                <ol className={styles.activities}>
                  {activities.map(activity => <ActivityRow key={activity.id} activity={activity} isToday={isToday} />)}
                </ol>
              ) : (
                <div className={styles.empty}>
                  <p>Sem plano de estudo.</p>
                  {isToday && <Link className={styles.action} href="/" prefetch={false}>Abrir plano de hoje <ArrowRight size={16} aria-hidden="true" /></Link>}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}

export default function AgendaPage() {
  return (
    <main className="lesson-shell">
      <header className="vocabulary-topbar">
        <EchoaBrand />
        <Link className="vocabulary-back" href="/"><ArrowLeft size={17} aria-hidden="true" /> Voltar ao início</Link>
      </header>
      <div className={`lesson-content ${styles.content}`}>
        <h1>Agenda de estudos</h1>
        <Suspense fallback={<p className="lesson-loading" role="status">Carregando sua agenda…</p>}>
          <AgendaContent />
        </Suspense>
      </div>
    </main>
  );
}
