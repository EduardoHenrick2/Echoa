"use client";

import Link from "next/link";
import { EchoaBrand } from "@/components/echoa-brand";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, AudioLines, Music2, ShieldCheck } from "lucide-react";
import { PixelBadge, PixelButton, PixelEmptyState, PixelErrorState, PixelIcon, PixelLoadingState, PixelPanel, PixelSectionHeader } from "@/components/pixel-ui";
import styles from "./music-catalog.module.css";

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

  return <main className={`lesson-shell ${styles.shell}`}>
    <header className={`vocabulary-topbar ${styles.topbar}`}><EchoaBrand href="/" /><Link className="vocabulary-back" href="/"><ArrowLeft size={17} /> Voltar ao início</Link></header>
    <div className={`lesson-content music-content ${styles.content}`}>
      <PixelSectionHeader headingLevel="h1" eyebrow="CONTEÚDO ORIGINAL · DIREITOS IDENTIFICADOS" title="Música"
        description="Ouça, acompanhe o verso e pratique vocabulário no contexto." icon={<Music2 />} />
      {loading ? <PixelLoadingState label="Carregando catálogo…" /> : error ?
        <PixelErrorState title={needsLogin ? "Entre para acessar Música" : "O catálogo não carregou"}>{error}
          {needsLogin ? <PixelButton href="/entrar">Entrar <ArrowRight size={16} /></PixelButton>
            : <PixelButton onClick={retryLoad}>Tentar novamente <ArrowRight size={16} /></PixelButton>}
        </PixelErrorState> : tracks.length === 0 ?
          <PixelEmptyState title="Ainda não há faixas disponíveis">Novas faixas originais aparecerão aqui quando estiverem prontas.</PixelEmptyState> :
          <div className={styles.trackGrid} aria-live="polite">{tracks.map(track =>
            <PixelPanel as="article" className={styles.trackCard} key={track.code} aria-labelledby={`track-${track.code}`}>
              <div className={styles.waveArt} aria-hidden="true"><AudioLines /></div>
              <div className={styles.trackCopy}>
                <div className={styles.badges}><PixelBadge tone="success"><ShieldCheck size={13} /> Direitos identificados</PixelBadge>
                  <PixelBadge>{track.tempoBpm} BPM</PixelBadge></div>
                <h2 id={`track-${track.code}`}>{track.title}</h2>
                <p className={styles.artist}>{track.artist}</p>
                <p className={styles.description}>{track.description}</p>
                <PixelButton href={`/musicas/${track.code}`} className={styles.trackAction}>Estudar faixa <ArrowRight size={16} /></PixelButton>
              </div>
            </PixelPanel>)}
          </div>}
      <p className={styles.footnote}><PixelIcon tone="muted"><ShieldCheck /></PixelIcon> Este catálogo inicial contém somente material original da Echoa. Nenhum serviço externo de mídia é chamado.</p>
    </div>
  </main>;
}
