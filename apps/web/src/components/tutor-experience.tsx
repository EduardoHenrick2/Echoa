import Link from "next/link";
import { ArrowLeft, BookOpen } from "lucide-react";
import { EchoaBrand } from "@/components/echoa-brand";
import { EchoaMascot } from "@/components/echoa-mascot";
import { PixelBadge, PixelButton, PixelPanel, PixelSectionHeader } from "@/components/pixel-ui";
import TutorView from "@/components/tutor-view";
import styles from "./tutor-experience.module.css";

export default function TutorExperience() {
  return <div className={`app-shell ${styles.experience}`}>
    <header className={styles.topbar}>
      <EchoaBrand href="/" />
      <div className={styles.topbarRight}>
        <PixelBadge tone="cyan">DEMO LOCAL · SEM LLM</PixelBadge>
        <PixelButton href="/" variant="secondary"><ArrowLeft size={16} /> Início</PixelButton>
      </div>
    </header>
    <PixelPanel className={styles.introPanel}>
      <PixelSectionHeader headingLevel="h1" eyebrow="PRÁTICA CONVERSACIONAL" title="Tutor IA"
        description="Simulações guiadas, exemplos e feedback local. As respostas seguem regras fixas; nenhum modelo externo participa."
        icon={<EchoaMascot className={styles.heroMascot} />} />
      <Link className={styles.helpLink} href="/licoes"><BookOpen size={15} /> Continue praticando em Lições</Link>
    </PixelPanel>
    <TutorView />
  </div>;
}
