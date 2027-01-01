import { useEffect, useRef, useState } from "react";
import { Mic, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { startVoiceRecording, type VoiceRecording } from "@/lib/voice-recording";
import { voiceTime, type VoiceDraft } from "@/lib/voice-rules";
import { voiceDraftStore } from "@/lib/voice-drafts";
import { sendVoice } from "@/lib/voice-client";
import type { ChatMessage } from "@/lib/chat-client";

export function VoiceRecorder({ me, peer, onSent, disabled, onBusy }: { me: string; peer: string; onSent: (m: ChatMessage) => void; disabled: boolean; onBusy: (busy: boolean) => void }) {
  const [active, setActive] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [draft, setDraft] = useState<VoiceDraft | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  useEffect(() => { onBusy(active || uploading); }, [active, uploading, onBusy]);
  const recording = useRef<VoiceRecording | null>(null);
  const busy = useRef(false);
  const mounted = useRef(true);
  const gesture = useRef<{ x: number; at: number; released?: "tap" | "send" | "cancel" } | null>(null);
  const started = useRef(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const key = `${me}:${peer}`;
  const clearTimer = () => { if (timer.current) clearInterval(timer.current); timer.current = null; };
  useEffect(() => {
    mounted.current = true;
    void voiceDraftStore(key).then(d => { if (mounted.current) setDraft(d); }).catch(() => {});
    return () => {
      mounted.current = false; clearTimer();
      const r = recording.current; recording.current = null;
      if (r) void r.finish().then(d => voiceDraftStore(key, d)).catch(() => {});
    };
  }, [key]);
  const retain = async (d: VoiceDraft) => {
    if (mounted.current) setDraft(d);
    try { await voiceDraftStore(key, d); }
    catch { if (mounted.current) setError("Recording is kept in this chat, but could not be saved on this device. Please retry before closing the app."); }
  };
  const upload = async (d: VoiceDraft) => {
    if (busy.current) return;
    busy.current = true; setUploading(true); setError(""); setProgress(0);
    try {
      const m = await sendVoice(peer, d, n => { if (mounted.current) setProgress(n); });
      await voiceDraftStore(key, null);
      if (mounted.current) { setDraft(null); onSent(m); }
    } catch (e) { if (mounted.current) setError(e instanceof Error ? e.message : "Your recording is kept. Tap Retry."); }
    finally { busy.current = false; if (mounted.current) setUploading(false); }
  };
  const finish = async (send: boolean) => {
    const r = recording.current;
    if (!r) { if (gesture.current) gesture.current.released = send ? "send" : "cancel"; return; }
    recording.current = null; clearTimer(); setActive(false);
    if (!send) { await r.cancel(); return; }
    try {
      const d = await r.finish(); await retain(d);
      if (mounted.current) await upload(d);
    } catch (e) { if (mounted.current) setError(e instanceof Error ? e.message : "Recording could not be finished."); }
  };
  const begin = async () => {
    if (busy.current || recording.current || disabled || draft) return;
    busy.current = true; setError("");
    try {
      const r = await startVoiceRecording();
      if (!mounted.current) { await r.cancel(); return; }
      recording.current = r; started.current = Date.now(); setSeconds(0); setActive(true);
      timer.current = setInterval(() => {
        const n = Math.min(300, Math.floor((Date.now() - started.current) / 1000)); setSeconds(n);
        if (n >= 300) void finish(true);
      }, 200);
      if (gesture.current?.released === "send") { busy.current = false; await finish(true); }
      if (gesture.current?.released === "cancel") await finish(false);
    } catch (e) { if (mounted.current) setError(e instanceof Error ? e.message : "Microphone permission is needed to send voice messages"); }
    finally { busy.current = false; }
  };
  const cancel = async () => { await finish(false); await voiceDraftStore(key, null).catch(() => {}); setDraft(null); setError(""); };
  return <>
    {(active || draft || error) && <div className="absolute inset-x-0 bottom-full rounded-2xl border border-border bg-card p-3 shadow-lg">
      <div className="flex min-w-0 items-center gap-2">
        <Button type="button" size="icon" variant="ghost" aria-label="Cancel voice message" disabled={uploading} onClick={() => void cancel()}><X className="h-4 w-4" /></Button>
        {active && <span aria-label="Recording" className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-destructive" />}
        <span role="timer" className="shrink-0 tabular-nums">{voiceTime(active ? seconds : draft?.duration ?? 0)}</span>
        <span className="min-w-0 flex-1 text-xs text-muted-foreground">{active ? "Slide to cancel" : uploading ? `Uploading ${progress}%` : draft ? "Recording ready" : ""}</span>
        {(active || draft) && <Button type="button" size="icon" aria-label="Send voice message" disabled={uploading} onClick={() => active ? void finish(true) : draft && void upload(draft)}><Send className="h-4 w-4" /></Button>}
      </div>
      {uploading && <progress aria-label="Voice upload progress" value={progress} max={100} className="w-full" />}
      {error && <p role="alert" className="mt-1 text-sm text-destructive">{error}</p>}
      {draft && error && <Button type="button" variant="secondary" disabled={uploading} onClick={() => void upload(draft)}>Retry</Button>}
    </div>}
    <Button type="button" size="icon" aria-label="Record voice message" className="touch-none select-none" disabled={disabled || uploading || Boolean(draft)}
      onPointerDown={e => {
        if (e.button !== 0 || active) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        gesture.current = { x: e.clientX, at: Date.now() }; void begin();
      }}
      onPointerMove={e => { if (gesture.current && e.clientX - gesture.current.x < -80) { gesture.current.released = "cancel"; void finish(false); } }}
      onPointerUp={() => {
        const g = gesture.current;
        if (!g || g.released === "cancel") return;
        g.released = Date.now() - g.at < 350 ? "tap" : "send";
        if (g.released === "send") void finish(true);
      }}
      onPointerCancel={() => void finish(false)}
      onClick={e => { if (e.detail === 0) { gesture.current = null; if (active) void finish(true); else void begin(); } }}>
      <Mic className={`h-4 w-4 ${active ? "text-destructive" : ""}`} />
    </Button>
  </>;
}
