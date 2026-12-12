"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, BadgeCheck, LockKeyhole, Trophy } from "lucide-react";
import { EchoaBrand } from "@/components/echoa-brand";
import { PixelBadge, PixelButton, PixelEmptyState, PixelLoadingState, PixelPanel, PixelSectionHeader } from "@/components/pixel-ui";
import { useUiLanguage, useUiText } from "@/lib/ui-language-provider";
import type { UiDictionary } from "@/lib/ui-language";
import styles from "./achievements-view.module.css";

type Achievement = { code: string; name: string; description: string; earnedAt: string | null };
const english: UiDictionary = {
  "Entre na sua conta para ver suas conquistas.": "Sign in to view your achievements.", "Não foi possível carregar suas conquistas.": "We couldn't load your achievements.", "Falha ao carregar as conquistas.": "Something went wrong while loading achievements.",
  "Início": "Home", "MARCOS DE PRÁTICA": "PRACTICE MILESTONES", "Conquistas": "Achievements", "Marcos registrados na sua conta conforme você pratica.": "Milestones recorded on your account as you practice.", "JORNADA": "JOURNEY",
  "Pontos de experiência e conquistas acompanham a prática; não são medidas de proficiência.": "Experience points and achievements track practice; they do not measure proficiency.", "Entrar": "Sign in", "Tentar novamente": "Try again", "Carregando suas conquistas…": "Loading your achievements…",
  "Nenhum marco disponível ainda": "No milestones available yet", "Quando novas conquistas fizerem parte da sua jornada, elas aparecerão aqui.": "New achievements will appear here as you make progress.", "MARCOS CONQUISTADOS": "MILESTONES EARNED", "PROGRESSO REGISTRADO": "PROGRESS RECORDED", "SUA JORNADA COMEÇA AQUI": "YOUR JOURNEY STARTS HERE",
  "Lista de conquistas": "Achievements list", "CONQUISTADA": "EARNED", "AINDA NÃO": "NOT YET", "Conquistada em {date}": "Earned on {date}", "Continue praticando para alcançar este marco.": "Keep practicing to reach this milestone.",
  "Primeiro passo": "First step", "Conclua sua primeira atividade de inglês.": "Complete your first English activity.", "Dez etapas": "Ten steps", "Conclua 10 atividades de inglês.": "Complete 10 English activities.",
  "Ritmo constante": "Steady rhythm", "Pratique em três dias consecutivos.": "Practice on three consecutive days.", "Semana de prática": "A week of practice", "Pratique em sete dias consecutivos.": "Practice on seven consecutive days.",
  "Em evolução": "Growing", "Acumule 100 pontos de experiência.": "Earn 100 experience points.", "Jornada em curso": "Journey underway", "Acumule 500 pontos de experiência.": "Earn 500 experience points.",
};

export default function AchievementsView() {
  const { language } = useUiLanguage();
  const t = useUiText(english);
  const [achievements, setAchievements] = useState<Achievement[] | null>(null);
  const [error, setError] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);

  const load = useCallback(async () => {
    setError("");
    setNeedsLogin(false);
    try {
      const response = await fetch("/api/echoa/achievements", { cache: "no-store" });
      if (response.status === 401) {
        setNeedsLogin(true);
        throw new Error("Entre na sua conta para ver suas conquistas.");
      }
      if (!response.ok) throw new Error("Não foi possível carregar suas conquistas.");
      setAchievements(await response.json() as Achievement[]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Falha ao carregar as conquistas.");
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load, loadAttempt]);

  const earnedCount = achievements?.filter(item => item.earnedAt !== null).length ?? 0;

  return <main className={`app-shell ${styles.shell}`}>
    <header className={styles.topbar}>
      <EchoaBrand href="/" />
      <PixelButton href="/" variant="secondary"><ArrowLeft size={16} /> {t("Início")}</PixelButton>
    </header>
    <div className={styles.content}>
      <PixelPanel className={styles.intro}>
        <PixelSectionHeader headingLevel="h1" eyebrow={t("MARCOS DE PRÁTICA")} title={t("Conquistas")}
          description={t("Marcos registrados na sua conta conforme você pratica.")}
          icon={<Trophy />} action={<PixelBadge tone="neutral">{t("JORNADA")}</PixelBadge>} />
        <p className={styles.integrityNote}>{t("Pontos de experiência e conquistas acompanham a prática; não são medidas de proficiência.")}</p>
      </PixelPanel>

      {error ? <PixelPanel className={styles.errorPanel}>
        <p role="alert">{t(error)}</p>
        {needsLogin
          ? <PixelButton href="/entrar">{t("Entrar")} <ArrowRight size={16} /></PixelButton>
          : <PixelButton type="button" onClick={() => setLoadAttempt(attempt => attempt + 1)}>{t("Tentar novamente")} <ArrowRight size={16} /></PixelButton>}
      </PixelPanel> : achievements === null
        ? <PixelLoadingState label={t("Carregando suas conquistas…")} />
        : achievements.length === 0
          ? <PixelEmptyState title={t("Nenhum marco disponível ainda")}>{t("Quando novas conquistas fizerem parte da sua jornada, elas aparecerão aqui.")}</PixelEmptyState>
          : <>
            <PixelPanel className={styles.summary}>
              <div><span className={styles.summaryLabel}>{t("MARCOS CONQUISTADOS")}</span><strong>{earnedCount}<small> / {achievements.length}</small></strong></div>
              <PixelBadge tone={earnedCount > 0 ? "success" : "neutral"}>{earnedCount > 0 ? t("PROGRESSO REGISTRADO") : t("SUA JORNADA COMEÇA AQUI")}</PixelBadge>
            </PixelPanel>
            <section className={styles.achievementGrid} aria-label={t("Lista de conquistas")}>
              {achievements.map(item => {
                const earned = item.earnedAt !== null;
                return <PixelPanel as="article" className={`${styles.achievementCard} ${earned ? styles.earned : styles.locked}`} key={item.code}>
                  <span className={styles.achievementIcon} aria-hidden="true">{earned ? <BadgeCheck /> : <LockKeyhole />}</span>
                  <div className={styles.achievementCopy}>
                    <div className={styles.cardHeading}>
                      <h2>{t(item.name)}</h2>
                      <PixelBadge tone={earned ? "success" : "neutral"}>{earned ? t("CONQUISTADA") : t("AINDA NÃO")}</PixelBadge>
                    </div>
                    <p>{t(item.description)}</p>
                    {earned
                      ? <time dateTime={item.earnedAt!}>{t("Conquistada em {date}", { date: new Intl.DateTimeFormat(language, { day: "2-digit", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(item.earnedAt!)) })}</time>
                      : <span className={styles.lockedLabel}>{t("Continue praticando para alcançar este marco.")}</span>}
                  </div>
                </PixelPanel>;
              })}
            </section>
          </>}
    </div>
  </main>;
}
