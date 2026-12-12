"use client";

import Link from "next/link";
import { EchoaBrand } from "@/components/echoa-brand";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { ArrowLeft, BookOpen, Check, Layers3, Plus, RotateCcw } from "lucide-react";
import { PixelBadge, PixelButton, PixelEmptyState, PixelErrorState, PixelIcon, PixelLoadingState, PixelPanel, PixelSectionHeader } from "@/components/pixel-ui";
import { useUiLanguage, useUiText } from "@/lib/ui-language-provider";
import type { UiDictionary } from "@/lib/ui-language";
import styles from "./vocabulary-view.module.css";

type Card = { id: string; term: string; meaning: string; dueDate: string; intervalDays: number; repetitionCount: number; easeFactor: number };
type QueueResponse = { cards: Card[] };
const EN: UiDictionary = {
  "Não foi possível preparar a operação.": "Could not prepare this action.", "Entre na sua conta para consultar suas revisões.": "Sign in to view your reviews.",
  "Não foi possível carregar a fila de revisão.": "Could not load the review queue.", "Erro ao carregar a fila.": "Error loading the queue.", "Esse termo já está no seu vocabulário.": "This term is already in your vocabulary.",
  "Confira o termo e o significado e tente novamente.": "Check the term and its meaning, then try again.", "Cartão adicionado à fila de hoje.": "Card added to today's queue.", "Não foi possível adicionar o cartão.": "Could not add the card.",
  "O cartão mudou de estado. Atualize a fila.": "The card changed. Refresh the queue.", "Não foi possível registrar a revisão.": "Could not record the review.", "Atualize a fila.": "Refresh the queue.", "Revisão registrada. Próxima revisão em {days}.": "Review recorded. Next review in {days}.",
  "Voltar ao início": "Back to home", "SUA MEMÓRIA EM MOVIMENTO": "YOUR MEMORY IN MOTION", "Vocabulário": "Vocabulary",
  "Revise no seu ritmo. Os próximos intervalos se ajustam à sua lembrança.": "Review at your own pace. Future intervals adapt to your recall.", "Fila de revisão": "Review queue", "Revisões de hoje": "Today's reviews", "cartão": "card", "cartões": "cards",
  "Carregando sua fila…": "Loading your queue…", "Entre para ver suas revisões": "Sign in to view your reviews", "Não foi possível carregar a fila": "Could not load the queue", "Entrar": "Sign in", "Tentar novamente": "Try again",
  "Sua fila está em dia": "Your queue is clear", "Adicione uma palavra e ela entra nas revisões de hoje.": "Add a word to include it in today's reviews.", "Tente lembrar do significado": "Try to recall the meaning", "Revelar significado": "Reveal meaning", "Como foi lembrar {term}?": "How well did you recall {term}?",
  "Nota {grade}: {label}": "Grade {grade}: {label}", "De novo": "Again", "Difícil": "Hard", "Médio": "Medium", "Fácil": "Easy", "Atualizar fila": "Refresh queue",
  "Adicionar palavra ao vocabulário": "Add a word to your vocabulary", "Novo cartão": "New card", "Adicione uma palavra ou expressão e seu significado para praticar depois.": "Add a word or phrase and its meaning to practice later.",
  "Palavra ou expressão": "Word or phrase", "Significado": "Meaning", "Salvando…": "Saving…", "Adicionar cartão": "Add card", "Escala de lembrança de 0 a 5 · intervalos determinados pelas respostas · cartões salvos na sua conta": "Recall scale from 0 to 5 · intervals are based on your answers · cards are saved to your account",
};
const gradeLabels = ["De novo", "Difícil", "Difícil", "Médio", "Fácil", "Fácil"];

async function getCsrfToken() {
  const response = await fetch("/api/echoa/auth/csrf", { cache: "no-store" });
  if (!response.ok) throw new Error("Não foi possível preparar a operação.");
  return (await response.json() as { requestToken: string }).requestToken;
}

export default function VocabularyView() {
  const { language } = useUiLanguage();
  const t = useUiText(EN);
  const [cards, setCards] = useState<Card[]>([]);
  const [term, setTerm] = useState("");
  const [meaning, setMeaning] = useState("");
  const [revealed, setRevealed] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [queueError, setQueueError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setQueueError(null);
    try {
      const response = await fetch("/api/echoa/vocabulary/reviews", { cache: "no-store" });
      if (response.status === 401) throw new Error("Entre na sua conta para consultar suas revisões.");
      if (!response.ok) throw new Error("Não foi possível carregar a fila de revisão.");
      const queue = await response.json() as QueueResponse;
      setCards(queue.cards); setQueueError(null);
    } catch (cause) {
      setCards([]);
      setQueueError(cause instanceof Error ? cause.message : "Erro ao carregar a fila.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadQueue(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadQueue]);

  async function addCard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusyId("new-card"); setFormError(null); setNotice(null);
    try {
      const requestToken = await getCsrfToken();
      const response = await fetch("/api/echoa/vocabulary/cards", {
        method: "POST", headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": requestToken },
        body: JSON.stringify({ term, meaning }),
      });
      if (response.status === 409) throw new Error("Esse termo já está no seu vocabulário.");
      if (!response.ok) throw new Error("Confira o termo e o significado e tente novamente.");
      setTerm(""); setMeaning(""); setNotice("Cartão adicionado à fila de hoje.");
      await loadQueue();
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "Não foi possível adicionar o cartão.");
    } finally { setBusyId(null); }
  }

  async function reviewCard(card: Card, grade: number) {
    setBusyId(card.id); setQueueError(null); setNotice(null);
    try {
      const requestToken = await getCsrfToken();
      const response = await fetch(`/api/echoa/vocabulary/cards/${card.id}/review`, {
        method: "POST", headers: {
          "Content-Type": "application/json", "X-CSRF-TOKEN": requestToken,
          "Idempotency-Key": crypto.randomUUID(),
        }, body: JSON.stringify({ grade }),
      });
      if (!response.ok) throw new Error(response.status === 409 ? "O cartão mudou de estado. Atualize a fila." : "Não foi possível registrar a revisão.");
      const result = await response.json() as { intervalDays: number };
      setCards(current => current.filter(item => item.id !== card.id));
      setRevealed(null);
      const interval = language === "en-US"
        ? `${new Intl.NumberFormat(language).format(result.intervalDays)} ${result.intervalDays === 1 ? "day" : "days"}`
        : `${result.intervalDays} dia${result.intervalDays === 1 ? "" : "s"}`;
      setNotice(t("Revisão registrada. Próxima revisão em {days}.", { days: interval }));
    } catch (cause) {
      setQueueError(cause instanceof Error ? cause.message : "Não foi possível registrar a revisão.");
    } finally { setBusyId(null); }
  }

  const needsLogin = queueError?.startsWith("Entre na sua conta") ?? false;
  return (
    <main className={`vocabulary-shell ${styles.shell}`}>
      <header className={`vocabulary-topbar ${styles.topbar}`}><EchoaBrand href="/" /><Link className="vocabulary-back" href="/"><ArrowLeft size={17}/> {t("Voltar ao início")}</Link></header>
      <div className={`vocabulary-content ${styles.content}`}>
      <PixelSectionHeader headingLevel="h1" eyebrow={t("SUA MEMÓRIA EM MOVIMENTO")} title={t("Vocabulário")}
          description={t("Revise no seu ritmo. Os próximos intervalos se ajustam à sua lembrança.")}
          icon={<Layers3 />} />

        <div className={styles.columns}>
          <PixelPanel as="section" className={styles.queue} aria-label={t("Fila de revisão")}>
            <PixelSectionHeader title={t("Revisões de hoje")} icon={<RotateCcw />} action={<PixelBadge tone="cyan">{new Intl.NumberFormat(language).format(cards.length)} {t(cards.length === 1 ? "cartão" : "cartões")}</PixelBadge>} />
            {loading ? <PixelLoadingState label={t("Carregando sua fila…")} /> : queueError && cards.length === 0 ?
              <PixelErrorState title={t(needsLogin ? "Entre para ver suas revisões" : "Não foi possível carregar a fila")}>{t(queueError)}
                {needsLogin ? <PixelButton href="/entrar">{t("Entrar")}</PixelButton> : <PixelButton onClick={() => void loadQueue()}>{t("Tentar novamente")} <RotateCcw size={15} /></PixelButton>}
              </PixelErrorState> : cards.length === 0 ?
                <PixelEmptyState title={t("Sua fila está em dia")}>{t("Adicione uma palavra e ela entra nas revisões de hoje.")}</PixelEmptyState> :
                <div className={styles.cards}>{cards.map(card => <article className={styles.card} key={card.id}>
                  <div className={styles.termBlock}><h3>{card.term}</h3><p>{revealed === card.id ? card.meaning : t("Tente lembrar do significado")}</p></div>
                  {revealed !== card.id ? <PixelButton variant="secondary" onClick={() => setRevealed(card.id)} disabled={busyId === card.id}><BookOpen size={15} /> {t("Revelar significado")}</PixelButton> :
                    <div className={styles.ratings} role="group" aria-label={t("Como foi lembrar {term}?", { term: card.term })}>
                      {[0, 1, 2, 3, 4, 5].map(grade => <button className={styles.rating} key={grade} type="button" disabled={busyId === card.id}
                        onClick={() => void reviewCard(card, grade)} aria-label={t("Nota {grade}: {label}", { grade, label: t(gradeLabels[grade]) })}>
                        <strong>{grade}</strong><span>{t(gradeLabels[grade])}</span>
                      </button>)}
                    </div>}
                </article>)}</div>}
            {queueError && cards.length > 0 && <p className={styles.error} role="alert">{t(queueError)}</p>}
            {notice && <p className={styles.notice} role="status">{notice}</p>}
            <PixelButton variant="secondary" className={styles.refresh} onClick={() => void loadQueue()} disabled={loading}><RotateCcw size={14}/> {t("Atualizar fila")}</PixelButton>
          </PixelPanel>

          <PixelPanel as="section" inset className={styles.add} aria-label={t("Adicionar palavra ao vocabulário")}>
            <PixelSectionHeader title={t("Novo cartão")} icon={<Plus />} />
            <p className={styles.formIntro}>{t("Adicione uma palavra ou expressão e seu significado para praticar depois.")}</p>
            <form className={styles.form} onSubmit={addCard}>
              <label htmlFor="vocabulary-term">{t("Palavra ou expressão")}</label>
              <input id="vocabulary-term" value={term} onChange={event => setTerm(event.target.value)} maxLength={120} required placeholder="e.g. make progress" />
              <label htmlFor="vocabulary-meaning">{t("Significado")}</label>
              <input id="vocabulary-meaning" value={meaning} onChange={event => setMeaning(event.target.value)} maxLength={240} required placeholder={language === "en-US" ? "to make progress" : "fazer progresso"} />
              {formError && <p className={styles.error} role="alert">{t(formError)}</p>}
              <PixelButton>{busyId === "new-card" ? t("Salvando…") : <><Plus size={16} /> {t("Adicionar cartão")}</>}</PixelButton>
            </form>
          </PixelPanel>
        </div>
        <p className={styles.method}><PixelIcon tone="muted"><Check /></PixelIcon> {t("Escala de lembrança de 0 a 5 · intervalos determinados pelas respostas · cartões salvos na sua conta")}</p>
      </div>
    </main>
  );
}
