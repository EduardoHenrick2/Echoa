import { Suspense } from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import { ArrowLeft, ArrowRight, CalendarDays, Check } from "lucide-react";
import { EchoaBrand } from "@/components/echoa-brand";
import { PixelBadge, PixelButton, PixelErrorState, PixelLoadingState, PixelPanel, PixelSectionHeader } from "@/components/pixel-ui";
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
  const apiBaseUrl = process.env.ECHOA_API_URL;
  if (!apiBaseUrl) return { state: "unavailable" };

  try {
    const response = await fetch(new URL("/api/v1/study-plan/week", apiBaseUrl), {
      headers: { cookie: `${auth.name}=${auth.value}` },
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
  const tone = activity.status === "Completed" ? "success" : activity.status === "Available" ? "cyan" : "neutral";

  return (
    <li className={styles.activity}>
      <div className={styles.activityName}>
        <strong>{activity.title}</strong>
        <span>{activity.detail}</span>
      </div>
      <div className={styles.activityMeta}>
        <span>{activity.durationMinutes} min</span>
        <PixelBadge tone={tone}>{planStatusLabel(activity.status)}</PixelBadge>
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
    const message = signedOut ? "Entre na sua conta para ver seus planos de estudo." : "Não foi possível carregar a agenda agora.";
    return <PixelErrorState title={signedOut ? "Acesse sua agenda" : "Agenda temporariamente indisponível"} action={signedOut
      ? <PixelButton href="/entrar">Entrar <ArrowRight size={16} /></PixelButton>
      : <form action="/agenda"><PixelButton type="submit">Tentar novamente <ArrowRight size={16} /></PixelButton></form>}>
      {message}
    </PixelErrorState>;
  }

  const { today, days } = result.week;
  return (
    <>
      <div className={styles.weekRange}>
        <PixelBadge tone="cyan">PLANO SEMANAL · UTC</PixelBadge>
        {rangeFormat.formatRange(new Date(days[0].date), new Date(days[6].date))} (UTC)
      </div>
      <div className={styles.days}>
        {days.map(({ date, activities }) => {
          const isToday = date === today;
          const headingId = `study-day-${date}`;
          const completed = activities.filter(activity => activity.status === "Completed").length;
          return (
            <PixelPanel className={styles.day} data-today={isToday || undefined} key={date} aria-labelledby={headingId}>
              <div className={styles.dayHeading}>
                {isToday && <PixelBadge tone="cyan">HOJE</PixelBadge>}
                <h2 id={headingId}><time dateTime={date} aria-current={isToday ? "date" : undefined}>{dayFormat.format(new Date(date))}</time></h2>
                {activities.length > 0 && <p><Check size={13} aria-hidden="true" /> {completed} de {activities.length} concluídas</p>}
              </div>
              {activities.length > 0 ? (
                <ol className={styles.activities}>
                  {activities.map(activity => <ActivityRow key={activity.id} activity={activity} isToday={isToday} />)}
                </ol>
              ) : (
                <div className={styles.empty}>
                  <p>{isToday ? "Seu plano de hoje ainda não tem atividades." : "Nenhuma atividade foi planejada para este dia."}</p>
                  {isToday && <Link className={styles.action} href="/" prefetch={false}>Abrir plano de hoje <ArrowRight size={16} aria-hidden="true" /></Link>}
                </div>
              )}
            </PixelPanel>
          );
        })}
      </div>
    </>
  );
}

export default function AgendaPage() {
  return (
    <main className={`app-shell ${styles.shell}`}>
      <header className={`vocabulary-topbar ${styles.topbar}`}>
        <EchoaBrand />
        <PixelButton href="/" variant="secondary"><ArrowLeft size={17} aria-hidden="true" /> Início</PixelButton>
      </header>
      <div className={styles.content}>
        <PixelPanel className={styles.intro}>
          <PixelSectionHeader headingLevel="h1" eyebrow="SEU PLANO EM UTC" title="Agenda de estudos"
            description="Acompanhe as atividades planejadas para cada dia e continue o que já começou."
            icon={<CalendarDays />} />
        </PixelPanel>
        <Suspense fallback={<PixelLoadingState label="Carregando sua agenda…" />}>
          <AgendaContent />
        </Suspense>
      </div>
    </main>
  );
}
