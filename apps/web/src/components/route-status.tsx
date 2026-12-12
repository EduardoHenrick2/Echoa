"use client";

import Link from "next/link";
import { EchoaBrand } from "@/components/echoa-brand";
import { useUiText } from "@/lib/ui-language-provider";
import type { UiDictionary } from "@/lib/ui-language";

const EN: UiDictionary = {
  "Abrindo lição...": "Opening lesson...",
  "Abrindo faixa…": "Opening track…",
  "Entre na sua conta para começar a lição.": "Sign in to start this lesson.",
  "Esta lição não está disponível.": "This lesson is unavailable.",
  "Não foi possível carregar esta lição agora.": "This lesson could not be loaded right now.",
  "Todas as lições": "All lessons",
  "Entrar": "Sign in",
  "Tentar novamente": "Try again",
};

export function RouteLoadingState({ label }: { label: "Abrindo lição..." | "Abrindo faixa…" }) {
  const t = useUiText(EN);
  return <main className="lesson-shell"><div className="lesson-content"><p className="lesson-loading">{t(label)}</p></div></main>;
}

export function ActivityLoadState({ state, planItemId }: {
  state: "signed-out" | "missing" | "unavailable";
  planItemId?: string;
}) {
  const t = useUiText(EN);
  const message = state === "signed-out"
    ? "Entre na sua conta para começar a lição."
    : state === "missing" ? "Esta lição não está disponível." : "Não foi possível carregar esta lição agora.";
  return (
    <main className="lesson-shell">
      <header className="vocabulary-topbar"><EchoaBrand /><Link className="vocabulary-back" href="/licoes">{t("Todas as lições")}</Link></header>
      <div className="lesson-content lesson-session">
        <section className="panel lesson-state">
          <p role={state === "unavailable" ? "alert" : undefined}>{t(message)}</p>
          {state === "signed-out" && <Link className="primary-button" href="/entrar">{t("Entrar")}</Link>}
          {state === "unavailable" && (
            <form>
              {planItemId && <input type="hidden" name="planItemId" value={planItemId} />}
              <button className="primary-button" type="submit">{t("Tentar novamente")}</button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
