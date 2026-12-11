import Link from "next/link";
import { cookies } from "next/headers";
import { Suspense } from "react";
import DashboardView from "@/components/dashboard-view";
import { EchoaMark } from "@/components/echoa-brand";
import { createDemoDashboard, type DashboardData } from "@/lib/dashboard";

async function getDashboard(): Promise<DashboardData | null> {
  const apiBaseUrl = process.env.ECHOA_API_URL;
  if (!apiBaseUrl) return null;

  const cookieStore = await cookies();
  const authCookie = cookieStore.get("echoa.auth");
  if (!authCookie) return null;

  try {
    const response = await fetch(`${apiBaseUrl.replace(/\/$/, "")}/api/v1/dashboard`, {
      headers: { cookie: `${authCookie.name}=${authCookie.value}` },
      cache: "no-store",
    });
    if (!response.ok) return null;
    return (await response.json()) as DashboardData;
  } catch {
    return null;
  }
}

async function DashboardContent() {
  const dashboard = await getDashboard();
  if (dashboard) return <DashboardView data={dashboard} />;

  if (process.env.NODE_ENV === "development") {
    return <DashboardView data={createDemoDashboard()} />;
  }

  return (
    <main className="signed-out-shell">
      <section className="signed-out-card">
        <EchoaMark className="signed-out-mark" />
        <p className="eyebrow">SUA JORNADA NO INGLÊS</p>
        <h1>Entre na sua conta</h1>
        <p>Faça login para ver seu plano, competências e progresso.</p>
        <Link className="primary-button" href="/entrar">Entrar <span aria-hidden="true">→</span></Link>
      </section>
    </main>
  );
}

function DashboardLoading() {
  return <main className="loading-shell"><EchoaMark className="loading-mark" /><p>Carregando sua jornada...</p></main>;
}

export default function Home() {
  return <Suspense fallback={<DashboardLoading />}><DashboardContent /></Suspense>;
}
