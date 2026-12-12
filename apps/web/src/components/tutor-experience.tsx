"use client";

import Link from "next/link";
import { ArrowLeft, BookOpen } from "lucide-react";
import { EchoaBrand } from "@/components/echoa-brand";
import { EchoaMascot } from "@/components/echoa-mascot";
import { PixelBadge, PixelButton, PixelPanel, PixelSectionHeader } from "@/components/pixel-ui";
import TutorView from "@/components/tutor-view";
import { useUiText } from "@/lib/ui-language-provider";
import type { UiDictionary } from "@/lib/ui-language";
import styles from "./tutor-experience.module.css";

const english: UiDictionary = {
  "DEMO LOCAL · SEM LLM": "LOCAL DEMO · NO LLM", "Início": "Home", "PRÁTICA CONVERSACIONAL": "CONVERSATION PRACTICE", "Tutor IA": "AI Tutor",
  "Simulações guiadas, exemplos e feedback local. As respostas seguem regras fixas; nenhum modelo externo participa.": "Guided role-plays, examples, and local feedback. Replies follow fixed rules; no external model is used.",
  "Continue praticando em Lições": "Keep practicing with Lessons",
};

export default function TutorExperience() {
  const t = useUiText(english);
  return <div className={`app-shell ${styles.experience}`}>
    <header className={styles.topbar}>
      <EchoaBrand href="/" />
      <div className={styles.topbarRight}>
        <PixelBadge tone="cyan">{t("DEMO LOCAL · SEM LLM")}</PixelBadge>
        <PixelButton href="/" variant="secondary"><ArrowLeft size={16} /> {t("Início")}</PixelButton>
      </div>
    </header>
    <PixelPanel className={styles.introPanel}>
      <PixelSectionHeader headingLevel="h1" eyebrow={t("PRÁTICA CONVERSACIONAL")} title={t("Tutor IA")}
        description={t("Simulações guiadas, exemplos e feedback local. As respostas seguem regras fixas; nenhum modelo externo participa.")}
        icon={<EchoaMascot className={styles.heroMascot} />} />
      <Link className={styles.helpLink} href="/licoes"><BookOpen size={15} /> {t("Continue praticando em Lições")}</Link>
    </PixelPanel>
    <TutorView />
  </div>;
}
