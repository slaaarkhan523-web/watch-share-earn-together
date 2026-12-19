import { useEffect, useRef, useState, type VideoHTMLAttributes } from "react";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";

type Props = Pick<VideoHTMLAttributes<HTMLVideoElement>, "src" | "preload" | "onLoadedMetadata" | "onPause" | "onError" | "onEnded" | "onTimeUpdate"> & {
  index: number;
  muted: boolean;
  onToggleSound: () => void;
  /** True for the video on screen, so a stream starts as soon as it is ready. */
  active?: boolean;
  /** A stream that cannot be played at all (the picture element reports plain files itself). */
  onStreamFailed?: () => void;
};

const isStream = (src: string | undefined): src is string => Boolean(src && /\.m3u8(\?|$)/i.test(src));

/** Playback state comes from the media element, never a simulated timer. */
export function FeedPlayback({ index, muted, onToggleSound, onPause, onTimeUpdate, active, onStreamFailed, src, ...mediaProps }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const [paused, setPaused] = useState(true);
  const [progress, setProgress] = useState(0);
  const live = useRef({ active, onStreamFailed });
  live.current = { active, onStreamFailed };

  // Adaptive streams: hls.js picks the quality for the connection; Safari plays them natively.
  useEffect(() => {
    const media = ref.current;
    if (!media || !isStream(src)) return;
    let cancelled = false;
    let stop = () => {};
    const start = () => { if (live.current.active && media.dataset["userPaused"] !== "true") void media.play().catch(() => {}); };
    const fail = () => { if (!cancelled) live.current.onStreamFailed?.(); };
    void import("hls.js").then(({ default: Hls }) => {
      if (cancelled) return;
      if (Hls.isSupported()) {
        const hls = new Hls({ capLevelToPlayerSize: true, maxBufferLength: 15 });
        stop = () => hls.destroy();
        hls.on(Hls.Events.MANIFEST_PARSED, start);
        hls.on(Hls.Events.ERROR, (_event, data) => { if (data.fatal) fail(); });
        hls.loadSource(src);
        hls.attachMedia(media);
      } else if (media.canPlayType("application/vnd.apple.mpegurl")) {
        media.addEventListener("loadedmetadata", start, { once: true });
        media.addEventListener("error", fail, { once: true });
        stop = () => { media.removeEventListener("loadedmetadata", start); media.removeEventListener("error", fail); };
        media.src = src;
      } else fail();
    }).catch(fail);
    return () => {
      cancelled = true;
      stop();
      media.removeAttribute("src");
      media.load();
    };
  }, [src]);

  const togglePlayback = () => {
    const media = ref.current;
    if (!media) return;
    if (media.paused) {
      media.dataset["userPaused"] = "false";
      void media.play().catch(() => {});
    } else {
      media.dataset["userPaused"] = "true";
      media.pause();
    }
  };

  return (
    <>
      <div className="absolute inset-x-0 bottom-14 top-0">
        <video
          {...mediaProps}
          {...(src && !isStream(src) ? { src } : {})}
          ref={ref}
          data-index={index}
          data-testid="feed-video"
          className="h-full w-full object-cover"
          muted={muted}
          playsInline
          onClick={togglePlayback}
          onPlay={() => setPaused(false)}
          onPause={(event) => { setPaused(true); onPause?.(event); }}
          onTimeUpdate={(event) => {
            const media = event.currentTarget;
            setProgress(Number.isFinite(media.duration) && media.duration > 0 ? Math.min(100, Math.max(0, media.currentTime / media.duration * 100)) : 0);
            onTimeUpdate?.(event);
          }}
        />
        {paused && <div data-testid="video-pause-indicator" className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center" aria-hidden="true">
          <Pause className="h-20 w-20 fill-foreground/80 text-foreground/90 drop-shadow-lg" strokeWidth={1.5} />
        </div>}
      </div>
      <div role="group" aria-label="Video controls" className="feed-control-bar absolute inset-x-0 bottom-0 z-20 flex h-14 items-center gap-3 px-3">
        <button type="button" aria-label={paused ? "Play video" : "Pause video"} onClick={togglePlayback} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-foreground text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground">
          {paused ? <Play className="ml-0.5 h-5 w-5 fill-current" /> : <Pause className="h-5 w-5 fill-current" />}
        </button>
        <div role="progressbar" aria-label="Video progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)} className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-foreground/25">
          <div className="h-full rounded-full bg-foreground transition-[width] duration-150 ease-linear" style={{ width: `${progress}%` }} />
        </div>
        <button type="button" aria-label={muted ? "Unmute" : "Mute"} aria-pressed={!muted} onClick={onToggleSound} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground focus-visible:outline-2 focus-visible:outline-foreground">
          {muted ? <VolumeX className="h-6 w-6" /> : <Volume2 className="h-6 w-6" />}
        </button>
      </div>
    </>
  );
}