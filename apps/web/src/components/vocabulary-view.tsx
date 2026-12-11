"use client";

import Link from "next/link";
import { EchoaBrand } from "@/components/echoa-brand";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { ArrowLeft, BookOpen, Check, Layers3, Plus, RotateCcw } from "lucide-react";
import { PixelBadge, PixelButton, PixelEmptyState, PixelErrorState, PixelIcon, PixelLoadingState, PixelPanel, PixelSectionHeader } from "@/components/pixel-ui";
import styles from "./vocabulary-view.module.css";

type Card = { id: string; term: string; meaning: string; dueDate: string; intervalDays: number; repetitionCount: number; easeFactor: number };
type QueueResponse = { cards: Card[] };

async function getCsrfToken() {
  const response = await fetch("/api/echoa/auth/csrf", { cache: "no-store" });
  if (!response.ok) throw new Error("Não foi possível preparar a operação.");
  return (await response.json() as { requestToken: string }).requestToken;
}

export default function VocabularyView() {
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
    try {
      const response = await fetch("/api/echoa/vocabulary/reviews", { cache: "no-store" });
      if (response.status === 401) throw new Error("Entre na sua conta para consultar suas revisões.");
      if (!response.ok) throw new Error("Não foi possível carregar a fila de revisão.");
      const queue = await response.json() as QueueResponse;
      setCards(queue.cards); setQueueError(null);
    } catch (cause) {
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
      setNotice(`Revisão registrada. Próxima revisão em ${result.intervalDays} dia${result.intervalDays === 1 ? "" : "s"}.`);
    } catch (cause) {
      setQueueError(cause instanceof Error ? cause.message : "Não foi possível registrar a revisão.");
    } finally { setBusyId(null); }
  }

  const needsLogin = queueError?.startsWith("Entre na sua conta") ?? false;
  return (
    <main className={`vocabulary-shell ${styles.shell}`}>
      <header className={`vocabulary-topbar ${styles.topbar}`}><EchoaBrand href="/" /><Link className="vocabulary-back" href="/"><ArrowLeft size={17}/> Voltar ao início</Link></header>
      <div className={`vocabulary-content ${styles.content}`}>
        <PixelSectionHeader headingLevel="h1" eyebrow="SUA MEMÓRIA EM MOVIMENTO" title="Vocabulário"
          description="Revise no seu ritmo. Os próximos intervalos se ajustam à sua lembrança."
          icon={<Layers3 />} />

        <div className={styles.columns}>
          <PixelPanel as="section" className={styles.queue} aria-label="Fila de revisão">
            <PixelSectionHeader title="Revisões de hoje" icon={<RotateCcw />} action={<PixelBadge tone="cyan">{cards.length} {cards.length === 1 ? "cartão" : "cartões"}</PixelBadge>} />
            {loading ? <PixelLoadingState label="Carregando sua fila…" /> : queueError && cards.length === 0 ?
              <PixelErrorState title={needsLogin ? "Entre para ver suas revisões" : "Não foi possível carregar a fila"}>{queueError}
                {needsLogin ? <PixelButton href="/entrar">Entrar</PixelButton> : <PixelButton onClick={() => void loadQueue()}>Tentar novamente <RotateCcw size={15} /></PixelButton>}
              </PixelErrorState> : cards.length === 0 ?
                <PixelEmptyState title="Sua fila está em dia">Adicione uma palavra e ela entra nas revisões de hoje.</PixelEmptyState> :
                <div className={styles.cards}>{cards.map(card => <article className={styles.card} key={card.id}>
                  <div className={styles.termBlock}><h3>{card.term}</h3><p>{revealed === card.id ? card.meaning : "Tente lembrar do significado"}</p></div>
                  {revealed !== card.id ? <PixelButton variant="secondary" onClick={() => setRevealed(card.id)} disabled={busyId === card.id}><BookOpen size={15} /> Revelar significado</PixelButton> :
                    <div className={styles.ratings} role="group" aria-label={`Como foi lembrar ${card.term}?`}>
                      {[0, 1, 2, 3, 4, 5].map(grade => <button className={styles.rating} key={grade} type="button" disabled={busyId === card.id}
                        onClick={() => void reviewCard(card, grade)} aria-label={`Nota ${grade}: ${["De novo", "Difícil", "Difícil", "Médio", "Fácil", "Fácil"][grade]}`}>
                        <strong>{grade}</strong><span>{["De novo", "Difícil", "Difícil", "Médio", "Fácil", "Fácil"][grade]}</span>
                      </button>)}
                    </div>}
                </article>)}</div>}
            {queueError && cards.length > 0 && <p className={styles.error} role="alert">{queueError}</p>}
            {notice && <p className={styles.notice} role="status">{notice}</p>}
            <PixelButton variant="secondary" className={styles.refresh} onClick={() => void loadQueue()} disabled={loading}><RotateCcw size={14}/> Atualizar fila</PixelButton>
          </PixelPanel>

          <PixelPanel as="section" inset className={styles.add} aria-label="Adicionar palavra ao vocabulário">
            <PixelSectionHeader title="Novo cartão" icon={<Plus />} />
            <p className={styles.formIntro}>Adicione uma palavra ou expressão e seu significado para praticar depois.</p>
            <form className={styles.form} onSubmit={addCard}>
              <label htmlFor="vocabulary-term">Palavra ou expressão</label>
              <input id="vocabulary-term" value={term} onChange={event => setTerm(event.target.value)} maxLength={120} required placeholder="e.g. make progress" />
              <label htmlFor="vocabulary-meaning">Significado</label>
              <input id="vocabulary-meaning" value={meaning} onChange={event => setMeaning(event.target.value)} maxLength={240} required placeholder="fazer progresso" />
              {formError && <p className={styles.error} role="alert">{formError}</p>}
              <PixelButton>{busyId === "new-card" ? "Salvando…" : <><Plus size={16} /> Adicionar cartão</>}</PixelButton>
            </form>
          </PixelPanel>
        </div>
        <p className={styles.method}><PixelIcon tone="muted"><Check /></PixelIcon> Escala de lembrança de 0 a 5 · intervalos determinados pelas respostas · cartões salvos na sua conta</p>
      </div>
    </main>
  );
}
