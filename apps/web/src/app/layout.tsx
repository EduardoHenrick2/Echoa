import type { Metadata } from "next";
import { Suspense } from "react";
import { EchoaMark } from "@/components/echoa-brand";
import { getRequestUiLanguage } from "@/lib/server-ui-language";
import { UiLanguageProvider } from "@/lib/ui-language-provider";
import "./globals.css";
import "./progress.css";
import "./account.css";

export const metadata: Metadata = {
  title: {
    default: "Echoa — Plataforma adaptativa de inglês",
    template: "%s | Echoa",
  },
  description:
    "Aprenda inglês conectando Listening, Speaking, Reading, Writing, Grammar, Vocabulary, Música e Tutor IA em uma jornada contínua com evidências separadas de gamificação.",
  applicationName: "Echoa",
  icons: {
    icon: "/brand/echoa-mark.svg",
  },
  openGraph: {
    title: "Echoa — Plataforma adaptativa de inglês",
    description:
      "Aprenda inglês conectando Listening, Speaking, Reading, Writing, Grammar, Vocabulary, Música e Tutor IA em uma jornada contínua com evidências separadas de gamificação.",
    siteName: "Echoa",
    type: "website",
    locale: "pt_BR",
  },
};

async function RequestLanguageContent({ children }: { children: React.ReactNode }) {
  const language = await getRequestUiLanguage();
  return <UiLanguageProvider initialLanguage={language}>{children}</UiLanguageProvider>;
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR">
      <body>
        <Suspense fallback={<main className="loading-shell" aria-busy="true" aria-label="Echoa"><EchoaMark className="loading-mark" /></main>}>
          <RequestLanguageContent>{children}</RequestLanguageContent>
        </Suspense>
      </body>
    </html>
  );
}
