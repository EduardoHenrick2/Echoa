"use client";

import Link from "next/link";
import { EchoaBrand } from "@/components/echoa-brand";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, AudioLines, Music2, ShieldCheck } from "lucide-react";
import { PixelBadge, PixelButton, PixelEmptyState, PixelErrorState, PixelIcon, PixelLoadingState, PixelPanel, PixelSectionHeader } from "@/components/pixel-ui";
import { useUiLanguage, useUiText } from "@/lib/ui-language-provider";
import type { UiDictionary } from "@/lib/ui-language";
import styles from "./music-catalog.module.css";

type Track = { code: string; title: string; artist: string; description: string; tempoBpm: number; audio: string; rights: { audioRights: string; lyricsRights: string } };

const EN: UiDictionary = {
  "Entre na sua conta para acessar Música.": "Sign in to access Music.", "O catálogo está temporariamente indisponível.": "The catalog is temporarily unavailable.",
  "Erro ao carregar o catálogo.": "Error loading the catalog.", "Voltar ao início": "Back to home", "CONTEÚDO ORIGINAL · DIREITOS IDENTIFICADOS": "ORIGINAL CONTENT · RIGHTS IDENTIFIED",
  "Música": "Music", "Ouça, acompanhe o verso e pratique vocabulário no contexto.": "Listen, follow the lyrics, and practice vocabulary in context.", "Carregando catálogo…": "Loading catalog…",
  "Entre para acessar Música": "Sign in to access Music", "O catálogo não carregou": "The catalog could not be loaded", "Entrar": "Sign in", "Tentar novamente": "Try again",
  "Ainda não há faixas disponíveis": "No tracks available yet", "Novas faixas originais aparecerão aqui quando estiverem prontas.": "New original tracks will appear here when they are ready.",
  "Direitos identificados": "Rights identified", "Estudar faixa": "Study track", "Este catálogo inicial contém somente material original da Echoa. Nenhum serviço externo de mídia é chamado.": "This initial catalog contains only original Echoa material. No external media service is used.",
  "Digite uma música do YouTube": "Type a YouTube song", "O vídeo pausa até você acertar o verso. Usa o YouTube e busca a letra no LRCLIB.": "The video pauses until you get the line right. Uses YouTube and finds the lyrics on LRCLIB.", "Escolher música": "Choose a song",
};

export default function MusicCatalogView() {
  const { language } = useUiLanguage();
  const t = useUiText(EN);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [error, setError] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [ownSongs, setOwnSongs] = useState(false);
  useEffect(() => {
    let active = true;
    // Only the configured owner receives 200; for everyone else the card stays hidden.
    void fetch("/api/echoa/rastro/status", { cache: "no-store" })
      .then(response => { if (active) setOwnSongs(response.ok); }).catch(() => undefined);
    return () => { active = false; };
  }, []);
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
    <header className={`vocabulary-topbar ${styles.topbar}`}><EchoaBrand href="/" /><Link className="vocabulary-back" href="/"><ArrowLeft size={17} /> {t("Voltar ao início")}</Link></header>
    <div className={`lesson-content music-content ${styles.content}`}>
      <PixelSectionHeader headingLevel="h1" eyebrow={t("CONTEÚDO ORIGINAL · DIREITOS IDENTIFICADOS")} title={t("Música")}
        description={t("Ouça, acompanhe o verso e pratique vocabulário no contexto.")} icon={<Music2 />} />
      {ownSongs && <PixelPanel as="article" className={styles.trackCopy} aria-labelledby="own-songs">
        <h2 id="own-songs">{t("Digite uma música do YouTube")}</h2>
        <p className={styles.description}>{t("O vídeo pausa até você acertar o verso. Usa o YouTube e busca a letra no LRCLIB.")}</p>
        <PixelButton href="/musicas/youtube" className={styles.trackAction}>{t("Escolher música")} <ArrowRight size={16} /></PixelButton>
      </PixelPanel>}
      {loading ? <PixelLoadingState label={t("Carregando catálogo…")} /> : error ?
        <PixelErrorState title={t(needsLogin ? "Entre para acessar Música" : "O catálogo não carregou")}>{t(error)}
          {needsLogin ? <PixelButton href="/entrar">{t("Entrar")} <ArrowRight size={16} /></PixelButton>
            : <PixelButton onClick={retryLoad}>{t("Tentar novamente")} <ArrowRight size={16} /></PixelButton>}
        </PixelErrorState> : tracks.length === 0 ?
          <PixelEmptyState title={t("Ainda não há faixas disponíveis")}>{t("Novas faixas originais aparecerão aqui quando estiverem prontas.")}</PixelEmptyState> :
          <div className={styles.trackGrid} aria-live="polite">{tracks.map(track =>
            <PixelPanel as="article" className={styles.trackCard} key={track.code} aria-labelledby={`track-${track.code}`}>
              <div className={styles.waveArt} aria-hidden="true"><AudioLines /></div>
              <div className={styles.trackCopy}>
                <div className={styles.badges}><PixelBadge tone="success"><ShieldCheck size={13} /> {t("Direitos identificados")}</PixelBadge>
                  <PixelBadge>{new Intl.NumberFormat(language).format(track.tempoBpm)} BPM</PixelBadge></div>
                <h2 id={`track-${track.code}`}>{t(track.title)}</h2>
                <p className={styles.artist}>{t(track.artist)}</p>
                <p className={styles.description}>{t(track.description)}</p>
                <PixelButton href={`/musicas/${track.code}`} className={styles.trackAction}>{t("Estudar faixa")} <ArrowRight size={16} /></PixelButton>
              </div>
            </PixelPanel>)}
          </div>}
      <p className={styles.footnote}><PixelIcon tone="muted"><ShieldCheck /></PixelIcon> {t("Este catálogo inicial contém somente material original da Echoa. Nenhum serviço externo de mídia é chamado.")}</p>
    </div>
  </main>;
}
