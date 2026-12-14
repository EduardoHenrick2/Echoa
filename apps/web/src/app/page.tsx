import { echoaUpstream } from "@/lib/echoa-upstream.server";
import { cookies } from "next/headers";
import { Suspense } from "react";
import DashboardView from "@/components/dashboard-view";
import { DashboardLoading, DashboardStatus } from "@/components/dashboard-status";
import { createDemoDashboard, type DashboardData } from "@/lib/dashboard";

type DashboardResult =
  | { state: "ready"; dashboard: DashboardData }
  | { state: "anonymous" | "expired" | "unavailable" };

async function getDashboard(): Promise<DashboardResult> {
  const cookieStore = await cookies();
  const authCookie = cookieStore.get("echoa.auth");
  if (!authCookie) return { state: "anonymous" };
  const upstream = echoaUpstream("/api/v1/dashboard", { cookie: `${authCookie.name}=${authCookie.value}` });
  if (!upstream) return { state: "unavailable" };

  try {
    const response = await fetch(upstream.url, {
      headers: upstream.headers,
      cache: "no-store",
      redirect: "error",
    });
    if (response.status === 401) return { state: "expired" };
    if (!response.ok) return { state: "unavailable" };
    return { state: "ready", dashboard: await response.json() as DashboardData };
  } catch {
    return { state: "unavailable" };
  }
}

async function DashboardContent() {
  const result = await getDashboard();
  if (result.state === "ready") return <DashboardView data={result.dashboard} />;

  if (result.state === "anonymous" && process.env.NODE_ENV === "development") {
    return <DashboardView data={createDemoDashboard()} preview />;
  }

  return <DashboardStatus state={result.state} />;
}

export default function Home() {
  return <Suspense fallback={<DashboardLoading />}><DashboardContent /></Suspense>;
}
