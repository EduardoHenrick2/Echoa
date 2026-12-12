"use client";

import Link from "next/link";
import { EchoaBrand } from "@/components/echoa-brand";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowUp, Bot, RotateCcw, ShieldCheck, UserRound } from "lucide-react";
import { recommendTutorScenario, type TutorRecommendation, type TutorRecentEvidence } from "@/lib/tutor-recommendation";

type Message = { id: number; role: "tutor" | "learner"; text: string };
type ScenarioId = "cafe-order" | "yesterday-story";

const scenarios: Array<{ id: ScenarioId; title: string; description: string; opening: string }> = [
  { id: "cafe-order", title: "No café", description: "Faça um pedido com educação", opening: "Vamos simular um pedido em inglês. Você está em um café. Peça um chá e um sanduíche de forma educada. Escreva sua fala em inglês." },
  { id: "yesterday-story", title: "Ontem", description: "Conte o que aconteceu", opening: "Vamos contar uma história curta. O que você fez ontem? Escreva uma frase em inglês no passado." },
];
const skillLabels: Record<TutorRecommendation["focusSkill"], string> = {
  Grammar: "gramática",
  Writing: "escrita",
  Vocabulary: "vocabulário",
};

export default function TutorView() {
  const [messages, setMessages] = useState<Message[]>([
    { id: 0, role: "tutor", text: "Oi! Escolha uma simulação para praticar. O tutor usa etapas e feedback fixos, sem modelo de IA externo." },
  ]);
  const [scenarioId, setScenarioId] = useState<ScenarioId | null>(null);
  const [turn, setTurn] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stateToken, setStateToken] = useState<string | null>(null);
  const [useRecentHistory, setUseRecentHistory] = useState(false);
  const [recommendation, setRecommendation] = useState<TutorRecommendation | null>(null);
  const [contextNotice, setContextNotice] = useState("");
  const [contextLoading, setContextLoading] = useState(false);
  const nextId = useRef(1);
  const contextRequestId = useRef(0);
  const contextAbortController = useRef<AbortController | null>(null);

  useEffect(() => () => contextAbortController.current?.abort(), []);

  async function updateHistoryPreference(enabled: boolean) {
    const requestId = ++contextRequestId.current;
    contextAbortController.current?.abort();
    contextAbortController.current = null;
    setUseRecentHistory(enabled);
    setRecommendation(null);
    setContextNotice("");
    if (!enabled) {
      setContextLoading(false);
      return;
    }

    setContextLoading(true);
    const controller = new AbortController();
    contextAbortController.current = controller;
    try {
      const response = await fetch("/api/echoa/progress", { cache: "no-store", signal: controller.signal });
      if (!response.ok) throw new Error("progress_unavailable");
      const progress = await response.json() as { recentEvidence?: TutorRecentEvidence[] };
      if (requestId !== contextRequestId.current) return;
      const suggested = recommendTutorScenario(progress.recentEvidence ?? []);
      setRecommendation(suggested);
      setContextNotice(suggested
        ? `Os ${suggested.relatedResults} resultados recentes de ${skillLabels[suggested.focusSkill]} podem valer outra prática. Sugerimos “${scenarios.find(item => item.id === suggested.scenarioId)?.title}”.`
        : "Ainda não há resultados recentes suficientes para sugerir um cenário específico.");
    } catch {
      if (requestId === contextRequestId.current && !controller.signal.aborted)
        setContextNotice("Não foi possível carregar seu histórico. Você ainda pode escolher qualquer cenário.");
    } finally {
      if (requestId === contextRequestId.current) {
        setContextLoading(false);
        contextAbortController.current = null;
      }
    }
  }

  function addMessage(role: Message["role"], text: string) {
    const id = nextId.current++;
    setMessages(current => [...current, { id, role, text }]);
  }

  function beginScenario(id: ScenarioId) {
    const selected = scenarios.find(item => item.id === id);
    if (!selected) return;
    setScenarioId(id);
    setTurn(0);
    setCompleted(false);
    setDraft("");
    setError(null);
    setStateToken(null);
    const firstId = nextId.current++;
    setMessages([{ id: firstId, role: "tutor", text: selected.title + ": " + selected.opening }]);
  }

  function resetConversation() {
    if (busy) return;
    contextRequestId.current += 1;
    contextAbortController.current?.abort();
    contextAbortController.current = null;
    setScenarioId(null);
    setTurn(0);
    setCompleted(false);
    setDraft("");
    setError(null);
    setStateToken(null);
    setUseRecentHistory(false);
    setRecommendation(null);
    setContextNotice("");
    setContextLoading(false);
    const introId = nextId.current++;
    setMessages([{ id: introId, role: "tutor", text: "Escolha uma simulação para começar outra prática." }]);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || busy || !scenarioId || completed) return;
    setBusy(true);
    setError(null);
    const learnerMessageId = nextId.current++;
    setMessages(current => [...current, { id: learnerMessageId, role: "learner", text: message }]);
    setDraft("");
    try {
      const csrf = await fetch("/api/echoa/auth/csrf", { cache: "no-store" });
      if (!csrf.ok) throw new Error("Não foi possível preparar a conversa.");
      const { requestToken } = await csrf.json() as { requestToken: string };
      const response = await fetch("/api/echoa/tutor/reply", {
        method: "POST", headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": requestToken },
        body: JSON.stringify({ message, scenarioId, turn, stateToken, includeMyProgress: useRecentHistory }),
      });
      if (response.status === 401) throw new Error("Entre na sua conta para usar o tutor.");
      if (!response.ok) throw new Error(response.status === 400 ? "Esta etapa não está disponível. Reinicie a simulação." : "Não foi possível responder agora. Tente novamente.");
      const result = await response.json() as { text: string; nextTurn: number | null; completed: boolean; stateToken: string | null };
      addMessage("tutor", result.text);
      setStateToken(result.stateToken);
      if (result.completed) setCompleted(true);
      else if (typeof result.nextTurn === "number") setTurn(result.nextTurn);
    } catch (cause) {
      setMessages(current => current.filter(item => item.id !== learnerMessageId));
      setDraft(message);
      setError(cause instanceof Error ? cause.message : "Erro ao conversar com o tutor.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="tutor-shell">
      <header className="vocabulary-topbar"><EchoaBrand href="/" /><Link className="vocabulary-back" href="/"><ArrowLeft size={17}/> Voltar ao início</Link></header>
      <div className="tutor-content">
        <div className="tutor-heading"><span className="title-icon cyan"><Bot size={22}/></span><div><p className="eyebrow">PRÁTICA DE INGLÊS</p><h1>Tutor IA <span className="local-demo-badge">MODO LOCAL</span></h1><p>Simulações curtas com retorno sobre cada resposta.</p></div></div>
        <section className="panel tutor-panel" aria-label="Conversa com o tutor">
          <div className="tutor-privacy"><ShieldCheck size={17}/><span>Mensagens ficam apenas nesta sessão. Você pode desligar o uso do progresso antes do próximo envio; pedidos já enviados não podem ser cancelados. Nada é enviado a serviços externos nem muda sua proficiência.</span></div>
          <div className="tutor-scenario-bar">
            {scenarioId ? <><span>Simulação: {scenarios.find(item => item.id === scenarioId)?.title}</span><button type="button" className="tutor-reset" onClick={resetConversation} disabled={busy}><RotateCcw size={14}/> Trocar cenário</button></> : <span>Escolha como quer praticar</span>}
          </div>
          <div className="tutor-context-choice">
            <label><input type="checkbox" checked={useRecentHistory} onChange={event => void updateHistoryPreference(event.target.checked)} disabled={busy}/><span>Usar meu progresso salvo para sugerir cenário e personalizar o retorno</span></label>
            <p id="tutor-context-status" role="status">{contextLoading ? "Consultando seu progresso…" : contextNotice || "Opcional. Usa resultados pontuados e sinais desta conta; não salva conversas, altera notas ou envia dados a modelos externos."}</p>
          </div>
          {!scenarioId && <div className="tutor-scenarios" aria-label="Cenários de prática">{scenarios.map(scenario => {
            const suggested = recommendation?.scenarioId === scenario.id;
            return <button key={scenario.id} type="button" className={suggested ? "tutor-scenario-suggested" : undefined} onClick={() => beginScenario(scenario.id)}><strong>{scenario.title}{suggested && <span className="tutor-suggested-label">Sugestão</span>}</strong><span>{scenario.description}</span></button>;
          })}</div>}
          <div className="tutor-messages" aria-live="polite" aria-relevant="additions text">{messages.map(message => <article key={message.id} className={"tutor-message " + message.role}><span className="tutor-avatar" aria-hidden="true">{message.role === "tutor" ? <Bot size={17}/> : <UserRound size={16}/>}</span><div><span className="tutor-speaker">{message.role === "tutor" ? "Echoa · prática local" : "Você"}</span><p>{message.text}</p></div></article>)}{busy && <p className="tutor-thinking" role="status">Preparando um retorno local…</p>}</div>
          {scenarioId && !completed && <form className="tutor-composer" onSubmit={submit}><label className="sr-only" htmlFor="tutor-message">Sua resposta em inglês</label><textarea id="tutor-message" value={draft} onChange={event => setDraft(event.target.value)} maxLength={1000} rows={2} placeholder="Escreva sua resposta em inglês…" required disabled={busy}/><div className="tutor-compose-footer"><span>{draft.length}/1000 · somente a mensagem atual é processada</span><button aria-label="Enviar resposta" disabled={busy || !draft.trim()}><ArrowUp size={19}/></button></div></form>}
          {completed && <div className="tutor-finished"><span role="status">Simulação concluída. Nenhuma nota ou competência foi alterada.</span><button type="button" className="tutor-reset" onClick={resetConversation} disabled={busy}><RotateCcw size={14}/> Praticar novamente</button></div>}
          {error && <p className="tutor-error" role="alert">{error}</p>}
        </section>
        <p className="tutor-note">As simulações usam exemplos originais e regras locais simples. O histórico e as estimativas são sinais de prática, não uma avaliação calibrada de fluência.</p>
      </div>
    </main>
  );
}
