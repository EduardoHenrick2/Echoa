import { echoaUpstream } from "@/lib/echoa-upstream.server";
import Link from "next/link";
import { cookies } from "next/headers";
import { Suspense } from "react";
import DashboardView from "@/components/dashboard-view";
import { EchoaMark } from "@/components/echoa-brand";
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

  const unavailable = result.state === "unavailable";
  return (
    <main className="signed-out-shell">
      <section className="signed-out-card">
        <EchoaMark className="signed-out-mark" />
        <h1>{unavailable ? "Seu painel está indisponível" : "Entre na sua conta"}</h1>
        {unavailable ? (
          <>
            <p>Não foi possível carregar seu plano e progresso agora.</p>
            <form action="/"><button className="primary-button" type="submit">Tentar novamente</button></form>
          </>
        ) : (
          <>
            <p>{result.state === "expired" ? "Sua sessão expirou. Entre novamente para continuar." : "Faça login para ver seu plano, competências e progresso."}</p>
            <Link className="primary-button" href="/entrar">Entrar <span aria-hidden="true">→</span></Link>
          </>
        )}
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
