import { echoaUpstream } from "@/lib/echoa-upstream.server";
import { Suspense } from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import { ArrowLeft, ArrowRight, CalendarDays, Check } from "lucide-react";
import { EchoaBrand } from "@/components/echoa-brand";
import { PixelBadge, PixelButton, PixelErrorState, PixelLoadingState, PixelPanel, PixelSectionHeader } from "@/components/pixel-ui";
import { planActivityHref, planStatusLabel, type DashboardPlanItem } from "@/lib/dashboard";
import { getRequestUiLanguage } from "@/lib/server-ui-language";
import { translateUiText, type UiDictionary, type UiLanguage } from "@/lib/ui-language";
import styles from "./agenda.module.css";

type AgendaActivity = Pick<DashboardPlanItem, "id" | "title" | "detail" | "durationMinutes" | "activityCode" | "status">;
type StudyWeek = { today: string; days: { date: string; activities: AgendaActivity[] }[] };
type StudyWeekResult = { state: "ready"; week: StudyWeek } | { state: "signed-out" | "unavailable" };

const EN: UiDictionary = {
  "Retomar": "Resume", "Iniciar": "Start", "Disponível": "Available", "Em andamento": "In progress", "Concluída": "Completed", "Pendente": "Pending",
  "Entre na sua conta para ver seus planos de estudo.": "Sign in to view your study plans.", "Não foi possível carregar a agenda agora.": "Could not load the agenda right now.",
  "Acesse sua agenda": "Access your agenda", "Agenda temporariamente indisponível": "Agenda temporarily unavailable", "Entrar": "Sign in", "Tentar novamente": "Try again",
  "PLANO SEMANAL · UTC": "WEEKLY PLAN · UTC", "HOJE": "TODAY", "{done} de {total} concluídas": "{done} of {total} completed",
  "Seu plano de hoje ainda não tem atividades.": "Your plan has no activities for today yet.", "Nenhuma atividade foi planejada para este dia.": "No activities are planned for this day.",
  "Abrir plano de hoje": "Open today's plan", "Início": "Home", "SEU PLANO EM UTC": "YOUR PLAN IN UTC", "Agenda de estudos": "Study agenda",
  "Acompanhe as atividades planejadas para cada dia e continue o que já começou.": "Follow the activities planned for each day and pick up where you left off.", "Carregando sua agenda…": "Loading your agenda…",
  "Passado simples": "Simple Past", "Um passeio à beira do rio": "A walk by the river", "Uma visita ao mercado": "A visit to the market",
  "Uma tarde na biblioteca": "A library afternoon", "Palavras de viagem": "Travel words", "Previsão do tempo": "Weather forecast",
  "Pedir algo emprestado": "Borrowing something", "Primeiro condicional": "First conditional", "Pedir um café": "Ordering coffee",
  "Encontro na estação": "Meeting at the station", "Mudança no horário": "A schedule change", "Uma frase sobre ontem": "A sentence about yesterday",
  "Um filme na noite anterior": "A film last night", "Uma mudança de rotina": "A change in routine", "Fazer um pedido no café": "Ordering at a café",
  "Pedir informações na rua": "Asking for directions", "Remarcar um compromisso": "Rescheduling an appointment",
  "Aviso da biblioteca": "Library announcement",
};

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

function ActivityRow({ activity, isToday, language }: { activity: AgendaActivity; isToday: boolean; language: UiLanguage }) {
  const t = (source: string, values?: Record<string, string | number>) => translateUiText(language, source, EN, values);
  const href = isToday ? planActivityHref(activity) : null;
  const action = t(activity.status === "InProgress" ? "Retomar" : "Iniciar");
  const tone = activity.status === "Completed" ? "success" : activity.status === "Available" ? "cyan" : "neutral";

  return (
    <li className={styles.activity}>
      <div className={styles.activityName}>
        <strong>{t(activity.title)}</strong>
        <span>{t(activity.detail)}</span>
      </div>
      <div className={styles.activityMeta}>
        <span>{new Intl.NumberFormat(language).format(activity.durationMinutes)} min</span>
        <PixelBadge tone={tone}>{t(planStatusLabel(activity.status))}</PixelBadge>
      </div>
      {href && (
        <Link href={href} className={styles.action} aria-label={`${action} ${t(activity.title)}`}>
          {action} <ArrowRight size={16} aria-hidden="true" />
        </Link>
      )}
    </li>
  );
}

async function AgendaContent({ language }: { language: UiLanguage }) {
  const t = (source: string, values?: Record<string, string | number>) => translateUiText(language, source, EN, values);
  const result = await getStudyWeek();
  if (result.state !== "ready") {
    const signedOut = result.state === "signed-out";
    const message = signedOut ? "Entre na sua conta para ver seus planos de estudo." : "Não foi possível carregar a agenda agora.";
    return <PixelErrorState title={t(signedOut ? "Acesse sua agenda" : "Agenda temporariamente indisponível")} action={signedOut
      ? <PixelButton href="/entrar">{t("Entrar")} <ArrowRight size={16} /></PixelButton>
      : <form action="/agenda"><PixelButton type="submit">{t("Tentar novamente")} <ArrowRight size={16} /></PixelButton></form>}>
      {t(message)}
    </PixelErrorState>;
  }

  const { today, days } = result.week;
  const dayFormat = new Intl.DateTimeFormat(language, { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });
  const rangeFormat = new Intl.DateTimeFormat(language, { day: "numeric", month: "long", timeZone: "UTC" });
  return (
    <>
      <div className={styles.weekRange}>
        <PixelBadge tone="cyan">{t("PLANO SEMANAL · UTC")}</PixelBadge>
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
                {isToday && <PixelBadge tone="cyan">{t("HOJE")}</PixelBadge>}
                <h2 id={headingId}><time dateTime={date} aria-current={isToday ? "date" : undefined}>{dayFormat.format(new Date(date))}</time></h2>
                {activities.length > 0 && <p><Check size={13} aria-hidden="true" /> {t("{done} de {total} concluídas", { done: completed, total: activities.length })}</p>}
              </div>
              {activities.length > 0 ? (
                <ol className={styles.activities}>
                  {activities.map(activity => <ActivityRow key={activity.id} activity={activity} isToday={isToday} language={language} />)}
                </ol>
              ) : (
                <div className={styles.empty}>
                  <p>{t(isToday ? "Seu plano de hoje ainda não tem atividades." : "Nenhuma atividade foi planejada para este dia.")}</p>
                  {isToday && <Link className={styles.action} href="/" prefetch={false}>{t("Abrir plano de hoje")} <ArrowRight size={16} aria-hidden="true" /></Link>}
                </div>
              )}
            </PixelPanel>
          );
        })}
      </div>
    </>
  );
}

export default async function AgendaPage() {
  const language = await getRequestUiLanguage();
  const t = (source: string) => translateUiText(language, source, EN);
  return (
    <main className={`app-shell ${styles.shell}`}>
      <header className={`vocabulary-topbar ${styles.topbar}`}>
        <EchoaBrand />
        <PixelButton href="/" variant="secondary"><ArrowLeft size={17} aria-hidden="true" /> {t("Início")}</PixelButton>
      </header>
      <div className={styles.content}>
        <PixelPanel className={styles.intro}>
          <PixelSectionHeader headingLevel="h1" eyebrow={t("SEU PLANO EM UTC")} title={t("Agenda de estudos")}
            description={t("Acompanhe as atividades planejadas para cada dia e continue o que já começou.")}
            icon={<CalendarDays />} />
        </PixelPanel>
        <Suspense fallback={<PixelLoadingState label={t("Carregando sua agenda…")} />}>
          <AgendaContent language={language} />
        </Suspense>
      </div>
    </main>
  );
}
