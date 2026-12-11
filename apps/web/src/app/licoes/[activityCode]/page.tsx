import ActivitySessionView from "@/components/activity-session-view";
import SpeakingPracticeView from "@/components/speaking-practice-view";
import { Suspense } from "react";
import "./speaking.css";

type PageProps = { params: Promise<{ activityCode: string }>; searchParams: Promise<{ planItemId?: string }> };

async function ActivityContent({ params, searchParams }: PageProps) {
  const [{ activityCode }, { planItemId }] = await Promise.all([params, searchParams]);
  return activityCode === "speaking-repeat-01"
    ? <SpeakingPracticeView activityCode={activityCode} />
    : <ActivitySessionView activityCode={activityCode} planItemId={planItemId ?? null} />;
}

function ActivityLoading() {
  return <main className="lesson-shell"><div className="lesson-content"><p className="lesson-loading">Abrindo lição...</p></div></main>;
}

export default function ActivityPage(props: PageProps) {
  return <Suspense fallback={<ActivityLoading />}><ActivityContent {...props} /></Suspense>;
}
