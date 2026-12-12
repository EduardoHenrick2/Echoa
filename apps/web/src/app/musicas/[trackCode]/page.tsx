import MusicTrackView from "@/components/music-track-view";
import { RouteLoadingState } from "@/components/route-status";
import { Suspense } from "react";

type PageProps = { params: Promise<{ trackCode: string }> };

async function TrackContent({ params }: PageProps) {
  const { trackCode } = await params;
  return <MusicTrackView trackCode={trackCode} />;
}

export default function MusicTrackPage(props: PageProps) {
  return <Suspense fallback={<RouteLoadingState label="Abrindo faixa…" />}><TrackContent {...props} /></Suspense>;
}
