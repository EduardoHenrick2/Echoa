import { echoaUpstream } from "@/lib/echoa-upstream.server";
import ActivitySessionView from "@/components/activity-session-view";
import SpeakingPracticeView from "@/components/speaking-practice-view";
import { ActivityLoadState, RouteLoadingState } from "@/components/route-status";
import type { LessonActivity } from "@/lib/lesson-activity";
import { cookies } from "next/headers";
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
  if (result.state !== "ready") return <ActivityLoadState state={result.state} planItemId={planItemId} />;
  const { activity } = result;
  const sessionKey = `${activity.code}:${planItemId ?? ""}`;
  return activity.practiceOnly
    ? <SpeakingPracticeView key={sessionKey} activity={activity} planItemId={planItemId ?? null} />
    : <ActivitySessionView key={sessionKey} activity={activity} planItemId={planItemId ?? null} />;
}

export default function ActivityPage(props: PageProps) {
  return <Suspense fallback={<RouteLoadingState label="Abrindo lição..." />}><ActivityContent {...props} /></Suspense>;
}
