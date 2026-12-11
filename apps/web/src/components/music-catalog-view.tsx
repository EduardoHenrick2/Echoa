"use client";

import Link from "next/link";
import { EchoaBrand } from "@/components/echoa-brand";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, AudioLines, Music2, ShieldCheck } from "lucide-react";

type Track = { code: string; title: string; artist: string; description: string; tempoBpm: number; audio: string; rights: { audioRights: string; lyricsRights: string } };

export default function MusicCatalogView() {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [error, setError] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadAttempt, setLoadAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    void fetch("/api/echoa/music/catalog", { cache: "no-store" }).then(async response => {
      if (response.status === 401) {
        if (active) setNeedsLogin(true);
        throw new Error("Entre na sua conta para acessar Música.");
      }
      if (!response.ok) throw new Error("O catálogo está temporariamente indisponível.");
      const data = await response.json() as Track[];
      if (active) setTracks(data);
    }).catch(cause => { if (active) setError(cause instanceof Error ? cause.message : "Erro ao carregar o catálogo."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [loadAttempt]);

  function retryLoad() {
    setError("");
    setNeedsLogin(false);
    setLoading(true);
    setLoadAttempt(attemptNumber => attemptNumber + 1);
  }

  return <main className="lesson-shell"><header className="vocabulary-topbar"><EchoaBrand href="/" /><Link className="vocabulary-back" href="/"><ArrowLeft size={17}/> Voltar ao início</Link></header><div className="lesson-content music-content"><div className="vocabulary-heading"><span className="title-icon cyan"><Music2 size={22}/></span><div><p className="eyebrow">CONTEÚDO ORIGINAL COM DIREITOS IDENTIFICADOS</p><h1>Música</h1><p>Ouça, acompanhe o verso e pratique vocabulário no contexto.</p></div></div>{loading ? <p className="lesson-loading" role="status">Carregando catálogo…</p> : error ? <section className="panel lesson-state"><p role="alert">{error}</p>{needsLogin ? <Link className="primary-button" href="/entrar">Entrar <ArrowRight size={16}/></Link> : <button className="primary-button" type="button" onClick={retryLoad}>Tentar novamente <ArrowRight size={16}/></button>}</section> : tracks.length === 0 ? <section className="panel lesson-state"><p role="status">Ainda não há faixas disponíveis.</p></section> : <div className="music-grid">{tracks.map(track => <article className="panel music-card" key={track.code}><div className="music-cover" aria-hidden="true"><AudioLines size={52}/><span>ORIGINAL DEMO</span></div><div className="music-card-copy"><span className="music-demo-tag"><ShieldCheck size={13}/> Direitos identificados</span><h2>{track.title}</h2><p className="music-artist">{track.artist} · {track.tempoBpm} BPM</p><p>{track.description}</p><Link className="primary-button" href={`/musicas/${track.code}`}>Estudar faixa <ArrowRight size={16}/></Link></div></article>)}</div>}<p className="lesson-footnote">Este catálogo inicial contém somente material original da Echoa. Nenhum serviço externo de mídia é chamado.</p></div></main>;
}
