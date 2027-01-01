import { useEffect, useRef, useState } from "react";
import { Mic, Pause, Play } from "lucide-react";
import { ChatAvatar } from "./ChatAvatar";
import { nextVoiceSpeed, seekVoice, voiceTime, voiceWaveform } from "@/lib/voice-rules";
import { markVoiceListened, readVoiceAudio } from "@/lib/voice-client";
import type { ChatMessage, ChatPerson } from "@/lib/chat-client";
let currentAudio: HTMLAudioElement | null = null;
export function stopVoicePlayback() { currentAudio?.pause(); currentAudio = null; }
export function VoiceMessage({ message, sender, mine }: { message: ChatMessage; sender: ChatPerson; mine: boolean }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [peaks, setPeaks] = useState<number[]>(Array(24).fill(0.2));
  const waveformLoaded = useRef(false);
  const abort = useRef<AbortController | null>(null);
  const [error, setError] = useState("");
  const [listened, setListened] = useState(Boolean(message.voice_listened_at));
  const acknowledged = useRef(false);
  const duration = Number(message.voice_duration ?? 0);
  useEffect(() => { if (message.voice_listened_at) setListened(true); }, [message.voice_listened_at]);
  useEffect(() => { const a = audio.current; return () => { abort.current?.abort(); a?.pause(); if (currentAudio === a) currentAudio = null; }; }, []);
  const loadWaveform = async () => {
    if (waveformLoaded.current || !message.voice_url || typeof AudioContext === "undefined") return;
    waveformLoaded.current = true;
    const controller = new AbortController(); abort.current = controller;
    const context = new AudioContext();
    try {
      const decoded = await context.decodeAudioData(await readVoiceAudio(message.id, controller.signal));
      if (!controller.signal.aborted) setPeaks(voiceWaveform(decoded.getChannelData(0)));
    } catch { /* The audio player still works if a device cannot decode the visual envelope. */ }
    finally { await context.close().catch(() => {}); }
  };
  const toggle = async () => {
    const a = audio.current; if (!a) return;
    setError("");
    if (!a.paused) { a.pause(); return; }
    if (currentAudio && currentAudio !== a) { currentAudio.pause(); currentAudio.currentTime = 0; }
    currentAudio = a;
    if (a.ended) a.currentTime = 0;
    try { await a.play(); void loadWaveform(); } catch { setError("Audio could not play. Check your connection and tap Retry."); }
  };
  const listen = () => {
    const a = audio.current; if (!a) return; setTime(a.currentTime);
    if (!mine && !a.paused && !a.seeking && !acknowledged.current && a.currentTime >= Math.min(1, duration / 2)) {
      acknowledged.current = true;
      void markVoiceListened(message.id).then(() => setListened(true)).catch(() => { acknowledged.current = false; });
    }
  };
  const seek = (value: number) => { if (audio.current) { audio.current.currentTime = seekVoice(value, duration); setTime(audio.current.currentTime); } };
  return <div className="w-64 max-w-full" aria-label="Voice message">
    <audio ref={audio} src={message.voice_url ?? undefined} preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => { setPlaying(false); setTime(0); }} onTimeUpdate={listen} onError={() => setError("Audio could not load. Check your connection and tap Retry.")} />
    <div className="flex items-center gap-2">
      <ChatAvatar name={sender.display_name || sender.username} url={sender.avatar_url} />
      <button type="button" className="shrink-0 rounded-full p-2" aria-label={playing ? "Pause voice message" : "Play voice message"} onClick={() => void toggle()}>{playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}</button>
      <div className="min-w-0 flex-1">
        <div className="relative h-8">
          <div aria-hidden="true" className="flex h-full items-center justify-between gap-0.5">{peaks.map((peak, i) => <span key={i} className={`w-1 rounded-full ${i / 24 <= time / Math.max(duration, 1) ? "bg-current" : "bg-current/30"}`} style={{ height: `${Math.round(peak * 28)}px` }} />)}</div>
          <input type="range" aria-label="Seek voice message" min={0} max={duration || 1} step={0.1} value={Math.min(time, duration || 1)} onChange={e => seek(Number(e.target.value) / Math.max(duration, 1))} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
        </div>
        <span className="text-xs tabular-nums">{voiceTime(time > 0 ? time : duration)}</span>
      </div>
    </div>
    <div className="mt-1 flex items-center justify-between">
      <Mic aria-label={listened ? "Voice listened" : "Voice not listened"} className={`h-3.5 w-3.5 ${listened ? "text-chat-seen" : "text-muted-foreground"}`} />
      <button type="button" aria-label="Playback speed" className="rounded-full bg-background/20 px-2 py-0.5 text-xs font-semibold" onClick={() => { const next = nextVoiceSpeed(speed); setSpeed(next); if (audio.current) audio.current.playbackRate = next; }}>{speed}x</button>
    </div>
    {error && <><p role="alert" className="mt-1 text-xs">{error}</p><button type="button" className="mt-1 underline" onClick={() => { audio.current?.load(); void toggle(); }}>Retry</button></>}
  </div>;
}
