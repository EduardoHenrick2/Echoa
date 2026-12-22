/** The part of the YouTube IFrame API this app uses. https://developers.google.com/youtube/iframe_api_reference */
export type YouTubePlayer = {
  playVideo(): void; pauseVideo(): void; seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number; getDuration(): number; destroy(): void;
  getVideoData?(): { title?: string; author?: string };
};
type PlayerOptions = {
  videoId: string; width: string; height: string; playerVars: Record<string, string | number>;
  events: { onReady(event: { target: YouTubePlayer }): void; onStateChange(event: { data: number }): void; onError(event: { data: number }): void };
};
type YouTubeApi = { Player: new (element: HTMLElement, options: PlayerOptions) => YouTubePlayer };
declare global { interface Window { YT?: Partial<YouTubeApi>; onYouTubeIframeAPIReady?: () => void } }

export const PLAYING = 1;
let loading: Promise<YouTubeApi> | null = null;

export function loadYouTubeApi(): Promise<YouTubeApi> {
  if (window.YT?.Player) return Promise.resolve(window.YT as YouTubeApi);
  loading ??= new Promise<YouTubeApi>((resolve, reject) => {
    const script = document.createElement("script");
    const fail = () => { loading = null; script.remove(); reject(new Error("youtube_unavailable")); };
    const timer = window.setTimeout(fail, 15_000);
    window.onYouTubeIframeAPIReady = () => { window.clearTimeout(timer); resolve(window.YT as YouTubeApi); };
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.onerror = () => { window.clearTimeout(timer); fail(); };
    document.head.append(script);
  });
  return loading;
}
