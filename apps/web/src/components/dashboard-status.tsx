"use client";

import Link from "next/link";
import { EchoaMark } from "@/components/echoa-brand";
import { useUiText } from "@/lib/ui-language-provider";
import type { UiDictionary } from "@/lib/ui-language";

const EN: UiDictionary = {
  "Seu painel está indisponível": "Your dashboard is unavailable",
  "Entre na sua conta": "Sign in to your account",
  "Não foi possível carregar seu plano e progresso agora.": "Your plan and progress could not be loaded right now.",
  "Tentar novamente": "Try again",
  "Sua sessão expirou. Entre novamente para continuar.": "Your session expired. Sign in again to continue.",
  "Faça login para ver seu plano, competências e progresso.": "Sign in to view your plan, skills, and progress.",
  "Entrar": "Sign in",
  "Carregando sua jornada...": "Loading your journey...",
};

type Status = "anonymous" | "expired" | "unavailable";

export function DashboardStatus({ state }: { state: Status }) {
  const t = useUiText(EN);
  const unavailable = state === "unavailable";
  return (
    <main className="signed-out-shell">
      <section className="signed-out-card">
        <EchoaMark className="signed-out-mark" />
        <h1>{t(unavailable ? "Seu painel está indisponível" : "Entre na sua conta")}</h1>
        {unavailable ? (
          <>
            <p>{t("Não foi possível carregar seu plano e progresso agora.")}</p>
            <form action="/"><button className="primary-button" type="submit">{t("Tentar novamente")}</button></form>
          </>
        ) : (
          <>
            <p>{state === "expired" ? t("Sua sessão expirou. Entre novamente para continuar.") : t("Faça login para ver seu plano, competências e progresso.")}</p>
            <Link className="primary-button" href="/entrar">{t("Entrar")} <span aria-hidden="true">→</span></Link>
          </>
        )}
      </section>
    </main>
  );
}

export function DashboardLoading() {
  const t = useUiText(EN);
  return <main className="loading-shell"><EchoaMark className="loading-mark" /><p>{t("Carregando sua jornada...")}</p></main>;
}
