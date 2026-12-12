"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, BadgeCheck, LockKeyhole, Trophy } from "lucide-react";
import { EchoaBrand } from "@/components/echoa-brand";
import { PixelBadge, PixelButton, PixelEmptyState, PixelLoadingState, PixelPanel, PixelSectionHeader } from "@/components/pixel-ui";
import styles from "./achievements-view.module.css";

type Achievement = { code: string; name: string; description: string; earnedAt: string | null };
const earnedDate = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "long", year: "numeric", timeZone: "UTC" });

export default function AchievementsView() {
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
      <PixelButton href="/" variant="secondary"><ArrowLeft size={16} /> Início</PixelButton>
    </header>
    <div className={styles.content}>
      <PixelPanel className={styles.intro}>
        <PixelSectionHeader headingLevel="h1" eyebrow="MARCOS DE PRÁTICA" title="Conquistas"
          description="Marcos registrados na sua conta conforme você pratica."
          icon={<Trophy />} action={<PixelBadge tone="neutral">JORNADA</PixelBadge>} />
        <p className={styles.integrityNote}>Pontos de experiência e conquistas acompanham a prática; não são medidas de proficiência.</p>
      </PixelPanel>

      {error ? <PixelPanel className={styles.errorPanel}>
        <p role="alert">{error}</p>
        {needsLogin
          ? <PixelButton href="/entrar">Entrar <ArrowRight size={16} /></PixelButton>
          : <PixelButton type="button" onClick={() => setLoadAttempt(attempt => attempt + 1)}>Tentar novamente <ArrowRight size={16} /></PixelButton>}
      </PixelPanel> : achievements === null
        ? <PixelLoadingState label="Carregando suas conquistas…" />
        : achievements.length === 0
          ? <PixelEmptyState title="Nenhum marco disponível ainda">Quando novas conquistas fizerem parte da sua jornada, elas aparecerão aqui.</PixelEmptyState>
          : <>
            <PixelPanel className={styles.summary}>
              <div><span className={styles.summaryLabel}>MARCOS CONQUISTADOS</span><strong>{earnedCount}<small> / {achievements.length}</small></strong></div>
              <PixelBadge tone={earnedCount > 0 ? "success" : "neutral"}>{earnedCount > 0 ? "PROGRESSO REGISTRADO" : "SUA JORNADA COMEÇA AQUI"}</PixelBadge>
            </PixelPanel>
            <section className={styles.achievementGrid} aria-label="Lista de conquistas">
              {achievements.map(item => {
                const earned = item.earnedAt !== null;
                return <PixelPanel as="article" className={`${styles.achievementCard} ${earned ? styles.earned : styles.locked}`} key={item.code}>
                  <span className={styles.achievementIcon} aria-hidden="true">{earned ? <BadgeCheck /> : <LockKeyhole />}</span>
                  <div className={styles.achievementCopy}>
                    <div className={styles.cardHeading}>
                      <h2>{item.name}</h2>
                      <PixelBadge tone={earned ? "success" : "neutral"}>{earned ? "CONQUISTADA" : "AINDA NÃO"}</PixelBadge>
                    </div>
                    <p>{item.description}</p>
                    {earned
                      ? <time dateTime={item.earnedAt!}>Conquistada em {earnedDate.format(new Date(item.earnedAt!))}</time>
                      : <span className={styles.lockedLabel}>Continue praticando para alcançar este marco.</span>}
                  </div>
                </PixelPanel>;
              })}
            </section>
          </>}
    </div>
  </main>;
}
