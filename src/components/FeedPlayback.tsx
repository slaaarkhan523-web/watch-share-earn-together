import { useEffect, useRef, useState, type VideoHTMLAttributes } from "react";
import { Pause, Play } from "lucide-react";
import type Hls from "hls.js";
import { lowStartLevel, PRELOAD_SECONDS, STREAM_RETRIES, videoThumbnail } from "@/lib/playback-rules";
import { cachedLoader, cacheMedia, readCachedMedia } from "@/lib/video-cache";

type Props = Pick<VideoHTMLAttributes<HTMLVideoElement>, "src" | "preload" | "onLoadedMetadata" | "onPause" | "onError" | "onEnded" | "onTimeUpdate"> & {
  index: number;
  /** True for the video on screen, so a stream starts as soon as it is ready. */
  active?: boolean;
  warm?: boolean;
  /** A stream that cannot be played at all (the picture element reports plain files itself). */
  onStreamFailed?: () => void;
};

const isStream = (src: string | undefined): src is string => Boolean(src && /\.m3u8(\?|$)/i.test(src));

/** Playback state comes from the media element, never a simulated timer. */
export function FeedPlayback({ index, onPause, onTimeUpdate, active, warm, onStreamFailed, src, ...mediaProps }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const stream = useRef<Hls | null>(null);
  const [paused, setPaused] = useState(true);
  const [progress, setProgress] = useState(0);
  const [loading, setLoading] = useState(true);
  const [poster, setPoster] = useState<string | undefined>();
  const live = useRef({ active, warm, onStreamFailed });
  live.current = { active, warm, onStreamFailed };

  useEffect(() => {
    const thumbnail = src ? videoThumbnail(src) : undefined;
    setPoster(thumbnail);
    if (!thumbnail) return;
    let cancelled = false;
    let objectUrl: string | undefined;
    void (async () => {
      const cached = await readCachedMedia(thumbnail);
      const response = cached ?? await fetch(thumbnail);
      if (!response.ok || cancelled) return;
      const bytes = await response.arrayBuffer();
      if (!cached) void cacheMedia(thumbnail, bytes);
      if (cancelled) return;
      objectUrl = URL.createObjectURL(new Blob([bytes], { type: "image/jpeg" }));
      setPoster(objectUrl);
    })().catch(() => {});
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [src]);

  // Adaptive streams: hls.js picks the quality for the connection; Safari plays them natively.
  useEffect(() => {
    const media = ref.current;
    if (!media || !isStream(src)) return;
    setLoading(true);
    setProgress(0);
    let cancelled = false;
    let retries = 0;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let stop = () => {};
    const start = () => { if (live.current.active && media.dataset["userPaused"] !== "true") void media.play().catch(() => {}); };
    const fail = () => { if (!cancelled) live.current.onStreamFailed?.(); };
    void import("hls.js").then(({ default: Hls }) => {
      if (cancelled) return;
      if (Hls.isSupported()) {
        const hls = new Hls({
          loader: cachedLoader(Hls), autoStartLoad: false, capLevelToPlayerSize: true,
          abrEwmaDefaultEstimate: 350000, abrBandWidthFactor: 0.7, abrBandWidthUpFactor: 0.5,
          maxBufferLength: live.current.active ? 12 : PRELOAD_SECONDS,
          maxMaxBufferLength: live.current.active ? 12 : PRELOAD_SECONDS, backBufferLength: 8,
          manifestLoadPolicy: { default: { ...Hls.DefaultConfig.manifestLoadPolicy.default, maxTimeToFirstByteMs: 20000, maxLoadTimeMs: 30000, errorRetry: { maxNumRetry: 2, retryDelayMs: 1000, maxRetryDelayMs: 3000 } } },
          fragLoadPolicy: { default: { ...Hls.DefaultConfig.fragLoadPolicy.default, maxTimeToFirstByteMs: 20000, maxLoadTimeMs: 60000, errorRetry: { maxNumRetry: 2, retryDelayMs: 1000, maxRetryDelayMs: 3000 } } },
        });
        stream.current = hls;
        stop = () => { hls.destroy(); stream.current = null; };
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          hls.startLevel = lowStartLevel(hls.levels);
          hls.nextAutoLevel = hls.startLevel;
          if (live.current.active || live.current.warm) hls.startLoad();
          start();
        });
        hls.on(Hls.Events.FRAG_BUFFERED, () => {
          if (!live.current.active && media.buffered.length && media.buffered.end(media.buffered.length - 1) >= PRELOAD_SECONDS) hls.stopLoad();
        });
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (!data.fatal || cancelled) return;
          if (retries++ >= STREAM_RETRIES) { fail(); return; }
          retryTimer = setTimeout(() => {
            if (cancelled) return;
            if (data.type === Hls.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError();
            else if (hls.levels.length) hls.startLoad(media.currentTime);
            else hls.loadSource(src);
          }, retries * 1000);
        });
        hls.loadSource(src);
        hls.attachMedia(media);
      } else if (media.canPlayType("application/vnd.apple.mpegurl")) {
        media.addEventListener("loadedmetadata", start, { once: true });
        const retry = () => {
          if (retries++ >= STREAM_RETRIES) { fail(); return; }
          const position = media.currentTime;
          retryTimer = setTimeout(() => { if (!cancelled) { media.load(); media.currentTime = position; } }, retries * 1000);
        };
        media.addEventListener("error", retry);
        stop = () => { media.removeEventListener("loadedmetadata", start); media.removeEventListener("error", retry); };
        media.src = src;
      } else fail();
    }).catch(fail);
    return () => {
      cancelled = true;
      clearTimeout(retryTimer);
      stop();
      media.removeAttribute("src");
      media.load();
    };
  }, [src]);

  useEffect(() => {
    const hls = stream.current;
    if (!hls) return;
    hls.config.maxBufferLength = active ? 12 : PRELOAD_SECONDS;
    hls.config.maxMaxBufferLength = active ? 12 : PRELOAD_SECONDS;
    if (active) hls.startLoad(ref.current?.currentTime ?? -1);
    else if (!warm) hls.stopLoad();
  }, [active, warm]);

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
          muted={false}
          poster={poster}
          playsInline
          onClick={togglePlayback}
          onPlay={() => { setPaused(false); setLoading(false); }}
          onLoadedData={() => setLoading(false)}
          onPause={(event) => { setPaused(true); onPause?.(event); }}
          onTimeUpdate={(event) => {
            const media = event.currentTarget;
            setProgress(Number.isFinite(media.duration) && media.duration > 0 ? Math.min(100, Math.max(0, media.currentTime / media.duration * 100)) : 0);
            onTimeUpdate?.(event);
          }}
        />
        {loading && poster && <img src={poster} alt="Video thumbnail" width={720} height={1280} className="pointer-events-none absolute inset-0 h-full w-full object-cover" />}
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
      </div>
    </>
  );
}