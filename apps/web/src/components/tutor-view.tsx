"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import { ArrowLeft, ArrowUp, AudioLines, Bot, ShieldCheck, UserRound } from "lucide-react";

type Message = { id: number; role: "tutor" | "learner"; text: string };

export default function TutorView() {
  const [messages, setMessages] = useState<Message[]>([
    { id: 0, role: "tutor", text: "Oi! Vamos praticar inglês? Escreva uma frase ou pergunte sobre o Simple Past. Este tutor local usa exemplos fixos, não um modelo de IA." },
  ]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || busy) return;
    setBusy(true); setError(null);
    const learnerMessageId = Date.now();
    setMessages(current => [...current, { id: learnerMessageId, role: "learner", text: message }]);
    setDraft("");
    try {
      const csrf = await fetch("/api/echoa/auth/csrf", { cache: "no-store" });
      if (!csrf.ok) throw new Error("Não foi possível preparar a conversa.");
      const { requestToken } = await csrf.json() as { requestToken: string };
      const response = await fetch("/api/echoa/tutor/reply", {
        method: "POST", headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": requestToken },
        body: JSON.stringify({ message }),
      });
      if (response.status === 401) throw new Error("Entre na sua conta para usar o tutor.");
      if (!response.ok) throw new Error("Não foi possível responder agora. Tente novamente.");
      const result = await response.json() as { text: string; mode: string; conversationPersisted: boolean };
      setMessages(current => [...current, { id: Date.now() + 1, role: "tutor", text: result.text }]);
    } catch (cause) {
      setMessages(current => current.filter(item => item.id !== learnerMessageId));
      setDraft(message);
      setError(cause instanceof Error ? cause.message : "Erro ao conversar com o tutor.");
    } finally { setBusy(false); }
  }

  return (
    <main className="tutor-shell">
      <header className="vocabulary-topbar"><Link className="brand" href="/"><span className="brand-mark"><b>E</b><AudioLines size={20} /></span><span>Echoa</span></Link><Link className="vocabulary-back" href="/"><ArrowLeft size={17}/> Voltar ao início</Link></header>
      <div className="tutor-content"><div className="tutor-heading"><span className="title-icon cyan"><Bot size={22}/></span><div><p className="eyebrow">PRÁTICA DE INGLÊS</p><h1>Tutor IA <span className="local-demo-badge">MODO LOCAL</span></h1><p>Uma demonstração guiada para praticar gramática e escrita.</p></div></div>
        <section className="panel tutor-panel" aria-label="Conversa com o tutor"><div className="tutor-privacy"><ShieldCheck size={17}/><span>Mensagens ficam nesta sessão, não são salvas nem enviadas a serviços externos.</span></div><div className="tutor-messages" aria-live="polite" aria-relevant="additions text">{messages.map(message => <article key={message.id} className={`tutor-message ${message.role}`}><span className="tutor-avatar" aria-hidden="true">{message.role === "tutor" ? <Bot size={17}/> : <UserRound size={16}/>}</span><div><span className="tutor-speaker">{message.role === "tutor" ? "Echoa · demonstração local" : "Você"}</span><p>{message.text}</p></div></article>)}{busy && <p className="tutor-thinking" role="status">Preparando uma dica local…</p>}</div><form className="tutor-composer" onSubmit={submit}><label className="sr-only" htmlFor="tutor-message">Sua mensagem</label><textarea id="tutor-message" value={draft} onChange={event => setDraft(event.target.value)} maxLength={1000} rows={2} placeholder="Escreva uma frase em inglês ou pergunte sobre o Simple Past…" required/><div className="tutor-compose-footer"><span>{draft.length}/1000 · só a mensagem atual é processada</span><button aria-label="Enviar mensagem" disabled={busy || !draft.trim()}><ArrowUp size={19}/></button></div></form>{error && <p className="tutor-error" role="alert">{error}</p>}</section>
        <p className="tutor-note">O tutor local responde com regras e exemplos fixos. Integrações com modelos externos continuam desativadas enquanto os requisitos de privacidade e aprovação estiverem pendentes.</p>
      </div>
    </main>
  );
}
