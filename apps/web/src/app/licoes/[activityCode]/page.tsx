import { echoaUpstream } from "@/lib/echoa-upstream.server";
import ActivitySessionView from "@/components/activity-session-view";
import SpeakingPracticeView from "@/components/speaking-practice-view";
import { EchoaBrand } from "@/components/echoa-brand";
import type { LessonActivity } from "@/lib/lesson-activity";
import { cookies } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";
import "./speaking.css";

type PageProps = { params: Promise<{ activityCode: string }>; searchParams: Promise<{ planItemId?: string }> };
type LessonResult = { state: "ready"; activity: LessonActivity } | { state: "signed-out" | "missing" | "unavailable" };

async function getLesson(activityCode: string): Promise<LessonResult> {
  if (!/^[a-z0-9-]{1,80}$/i.test(activityCode)) return { state: "missing" };
  const auth = (await cookies()).get("echoa.auth");
  if (!auth) return { state: "signed-out" };
  const upstream = echoaUpstream(`/api/v1/activities/${activityCode}`, { cookie: `${auth.name}=${auth.value}` });
  if (!upstream) return { state: "unavailable" };

  try {
    const response = await fetch(upstream.url, {
      headers: upstream.headers,
      cache: "no-store",
      redirect: "error",
    });
    if (response.status === 401) return { state: "signed-out" };
    if (response.status === 404) return { state: "missing" };
    if (!response.ok) return { state: "unavailable" };
    return { state: "ready", activity: await response.json() as LessonActivity };
  } catch {
    return { state: "unavailable" };
  }
}

async function ActivityContent({ params, searchParams }: PageProps) {
  const [{ activityCode }, { planItemId }] = await Promise.all([params, searchParams]);
  const result = await getLesson(activityCode);
  if (result.state !== "ready") {
    const messages = {
      "signed-out": "Entre na sua conta para começar a lição.",
      missing: "Esta lição não está disponível.",
      unavailable: "Não foi possível carregar esta lição agora.",
    };
    return (
      <main className="lesson-shell">
        <header className="vocabulary-topbar"><EchoaBrand /><Link className="vocabulary-back" href="/licoes">Todas as lições</Link></header>
        <div className="lesson-content lesson-session">
          <section className="panel lesson-state">
            <p role={result.state === "unavailable" ? "alert" : undefined}>{messages[result.state]}</p>
            {result.state === "signed-out" && <Link className="primary-button" href="/entrar">Entrar</Link>}
            {result.state === "unavailable" && (
              <form>
                {planItemId && <input type="hidden" name="planItemId" value={planItemId} />}
                <button className="primary-button" type="submit">Tentar novamente</button>
              </form>
            )}
          </section>
        </div>
      </main>
    );
  }
  const { activity } = result;
  const sessionKey = `${activity.code}:${planItemId ?? ""}`;
  return activity.practiceOnly
    ? <SpeakingPracticeView key={sessionKey} activity={activity} planItemId={planItemId ?? null} />
    : <ActivitySessionView key={sessionKey} activity={activity} planItemId={planItemId ?? null} />;
}

function ActivityLoading() {
  return <main className="lesson-shell"><div className="lesson-content"><p className="lesson-loading">Abrindo lição...</p></div></main>;
}

export default function ActivityPage(props: PageProps) {
  return <Suspense fallback={<ActivityLoading />}><ActivityContent {...props} /></Suspense>;
}
