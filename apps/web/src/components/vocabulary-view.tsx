"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { ArrowLeft, AudioLines, BookOpen, Check, Layers3, Plus, RotateCcw } from "lucide-react";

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
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadQueue = useCallback(async () => {
    try {
      const response = await fetch("/api/echoa/vocabulary/reviews", { cache: "no-store" });
      if (response.status === 401) throw new Error("Entre na sua conta para consultar suas revisões.");
      if (!response.ok) throw new Error("Não foi possível carregar a fila de revisão.");
      const queue = await response.json() as QueueResponse;
      setCards(queue.cards);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Erro ao carregar a fila.");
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
    setBusyId("new-card"); setError(null); setNotice(null);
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
      setError(cause instanceof Error ? cause.message : "Não foi possível adicionar o cartão.");
    } finally { setBusyId(null); }
  }

  async function reviewCard(card: Card, grade: number) {
    setBusyId(card.id); setError(null); setNotice(null);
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
      setError(cause instanceof Error ? cause.message : "Não foi possível registrar a revisão.");
    } finally { setBusyId(null); }
  }

  return (
    <main className="vocabulary-shell">
      <header className="vocabulary-topbar"><Link className="brand" href="/"><span className="brand-mark"><b>E</b><AudioLines size={20} /></span><span>Echoa</span></Link><Link className="vocabulary-back" href="/"><ArrowLeft size={17}/> Voltar ao início</Link></header>
      <div className="vocabulary-content">
        <div className="vocabulary-heading"><span className="title-icon cyan"><Layers3 size={21}/></span><div><p className="eyebrow">SUA MEMÓRIA EM MOVIMENTO</p><h1>Vocabulário</h1><p>Revise no seu ritmo. Os próximos intervalos se ajustam à sua lembrança.</p></div></div>

        <div className="vocabulary-columns">
          <section className="panel vocabulary-queue"><div className="panel-title"><span className="title-icon cyan"><RotateCcw size={19}/></span><h2>Revisões de hoje</h2><span className="vocabulary-count">{cards.length}</span></div>
            {loading ? <p className="vocabulary-empty">Carregando sua fila...</p> : error && cards.length === 0 ? <p className="vocabulary-empty" role="status">{error}</p> : cards.length === 0 ? <div className="vocabulary-empty"><Check size={22}/><p>Sua fila está em dia.</p><span>Adicione uma palavra e ela entra nas revisões de hoje.</span></div> : <div className="vocabulary-cards">{cards.map(card => <article className="vocabulary-card" key={card.id}><div><p className="vocabulary-term">{card.term}</p><p className="vocabulary-meaning">{revealed === card.id ? card.meaning : "Tente lembrar do significado"}</p></div>{revealed !== card.id ? <button className="secondary-button" onClick={() => setRevealed(card.id)} disabled={busyId === card.id}><BookOpen size={15}/> Revelar significado</button> : <div className="recall-ratings" aria-label={`Como foi lembrar ${card.term}?`}>{[0,1,2,3,4,5].map(grade => <button key={grade} disabled={busyId === card.id} onClick={() => void reviewCard(card, grade)}><strong>{grade}</strong><span>{["De novo","Difícil","Difícil","Médio","Fácil","Fácil"][grade]}</span></button>)}</div>}</article>)}</div>}
            {error && cards.length > 0 && <p className="vocabulary-error" role="alert">{error}</p>}
            {notice && <p className="vocabulary-notice" role="status">{notice}</p>}
            <button className="text-button" onClick={() => void loadQueue()} disabled={loading}><RotateCcw size={14}/> Atualizar fila</button>
          </section>

          <section className="panel vocabulary-add"><div className="panel-title"><span className="title-icon cyan"><Plus size={20}/></span><h2>Novo cartão</h2></div><p>Adicione uma palavra e seu significado para praticar depois.</p>
            <form onSubmit={addCard}><label htmlFor="vocabulary-term">Palavra ou expressão</label><input id="vocabulary-term" value={term} onChange={event => setTerm(event.target.value)} maxLength={120} required placeholder="e.g. make progress"/><label htmlFor="vocabulary-meaning">Significado</label><input id="vocabulary-meaning" value={meaning} onChange={event => setMeaning(event.target.value)} maxLength={240} required placeholder="fazer progresso"/>{error && cards.length > 0 && <p className="vocabulary-error" role="alert">{error}</p>}<button className="primary-button" disabled={busyId === "new-card"}><Plus size={16}/> Adicionar cartão</button></form>
          </section>
        </div>
        <p className="vocabulary-method">Escala de lembrança 0–5 · Intervalos determinísticos · Seus cartões ficam na sua conta</p>
      </div>
    </main>
  );
}
