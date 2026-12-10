import MusicTrackView from "@/components/music-track-view";
import { Suspense } from "react";

type PageProps = { params: Promise<{ trackCode: string }> };

async function TrackContent({ params }: PageProps) {
  const { trackCode } = await params;
  return <MusicTrackView trackCode={trackCode} />;
}

export default function MusicTrackPage(props: PageProps) {
  return <Suspense fallback={<main className="lesson-shell"><div className="lesson-content"><p className="lesson-loading">Abrindo faixa…</p></div></main>}><TrackContent {...props} /></Suspense>;
}
