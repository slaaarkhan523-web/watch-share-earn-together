import { useEffect, useRef, useState, type VideoHTMLAttributes } from "react";

import { Pause } from "lucide-react";
import type Hls from "hls.js";
import { lowStartLevel, PRELOAD_SECONDS, STREAM_RETRIES, videoFit } from "@/lib/playback-rules";
import { MediaBackdrop } from "@/components/MediaBackdrop";
import { useThumbnail } from "@/components/PostThumbnail";
import { cachedLoader } from "@/lib/video-cache";

type Props = Pick<VideoHTMLAttributes<HTMLVideoElement>, "src" | "preload" | "onLoadedMetadata" | "onPause" | "onError" | "onEnded" | "onTimeUpdate"> & {
  index: number;
  fullScreen?: boolean;
  thumbnailUrl?: string | null;
  onOpen?: (time: number) => void;
  /** True for the video on screen, so a stream starts as soon as it is ready. */
  active?: boolean;
  warm?: boolean;
  /** A stream that cannot be played at all (the picture element reports plain files itself). */
  onStreamFailed?: () => void;
};

const isStream = (src: string | undefined): src is string => Boolean(src && /\.m3u8(\?|$)/i.test(src));

/** Playback state comes from the media element, never a simulated timer. */
export function FeedPlayback({ index, onPause, onTimeUpdate, onLoadedMetadata, active, warm, onStreamFailed, src, fullScreen, thumbnailUrl, onOpen, ...mediaProps }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const stream = useRef<Hls | null>(null);
  const [paused, setPaused] = useState(true);
  const [progress, setProgress] = useState(0);
  const [buffering, setBuffering] = useState(true);
  const thumbnail=useThumbnail({post_type:'video',video_url:src??'',thumbnail_url:thumbnailUrl??null},Boolean(src));
  const poster=thumbnail.src;
  // Shown whole until the real shape is known, so a wide video is never zoomed first.
  const [fit, setFit] = useState<"cover" | "contain">("contain");
  const live = useRef({ active, warm, onStreamFailed });
  live.current = { active, warm, onStreamFailed };

  useEffect(()=>{setBuffering(true);},[src]);

  // Adaptive streams: hls.js picks the quality for the connection; Safari plays them natively.
  useEffect(() => {
    const media = ref.current;
    if (!media || !isStream(src)) return;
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
      <div className="absolute inset-x-0 bottom-14 top-0 overflow-hidden bg-black">
        {fit === "contain" && <MediaBackdrop src={poster} />}
        <video
          {...mediaProps}
          preload={isStream(src) && (active || warm) ? "auto" : mediaProps.preload}
          {...(src && !isStream(src) ? { src } : {})}
          ref={ref}
          data-index={index}
          data-testid="feed-video"
          data-fit={fit}
          className={`relative h-full w-full ${fit === "cover" ? "object-cover" : "object-contain"}`}
          muted={false}
          poster={poster}
          playsInline
          onClick={() => { const media = ref.current; if (onOpen && media) { onOpen(media.currentTime); media.pause(); } else togglePlayback(); }}
          onWaiting={() => setBuffering(true)}
          onPlaying={() => setBuffering(false)}

          onLoadedMetadata={(event) => { setFit(videoFit(event.currentTarget.videoWidth, event.currentTarget.videoHeight)); onLoadedMetadata?.(event); }}
          onPlay={() => setPaused(false)}
          onPause={(event) => { setPaused(true); onPause?.(event); }}
          onTimeUpdate={(event) => {
            const media = event.currentTarget;
            setProgress(Number.isFinite(media.duration) && media.duration > 0 ? Math.min(100, Math.max(0, media.currentTime / media.duration * 100)) : 0);
            onTimeUpdate?.(event);
          }}
        />
        {src && buffering && poster && <img src={poster} alt="Video thumbnail" width={360} height={640} onError={thumbnail.onError} className="pointer-events-none absolute inset-0 h-full w-full object-contain" />}
        {src && buffering && <p role="status" className="pointer-events-none absolute inset-x-0 top-20 text-center text-sm text-foreground">Loading video…</p>}
        {!fullScreen && paused && (!src || !buffering) && <div data-testid="video-pause-indicator" className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center" aria-hidden="true"><Pause className="h-20 w-20 fill-foreground/80 text-foreground/90 drop-shadow-lg" strokeWidth={1.5} /></div>}
      </div>
      <div role="group" aria-label="Video controls" className="feed-control-bar absolute inset-x-0 bottom-0 z-20 flex h-14 items-center gap-3 px-3">
        {!fullScreen && <button type="button" aria-label={paused ? "Play video" : "Pause video"} onClick={togglePlayback} className="h-11 shrink-0 rounded-full px-3 text-sm font-semibold text-foreground">{paused ? 'Play' : 'Pause'}</button>}
        <input type="range" aria-label="Video progress" min={0} max={100} step={0.1} value={progress} className="h-6 min-w-0 flex-1 accent-primary" onChange={e => { const media = ref.current; if (media && Number.isFinite(media.duration)) { media.currentTime = Number(e.target.value) / 100 * media.duration; setProgress(Number(e.target.value)); } }} />
      </div>
    </>
  );
}