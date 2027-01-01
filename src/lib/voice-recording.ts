import { Capacitor, registerPlugin } from "@capacitor/core";
import { VOICE_PERMISSION_ERROR, type VoiceDraft } from "./voice-rules";
interface NativeRecorder {
  start(): Promise<void>;
  stop(): Promise<{ base64: string; duration: number }>;
  cancel(): Promise<void>;
}
const NativeVoice = registerPlugin<NativeRecorder>("SidooVoice");
export type VoiceRecording = { finish: () => Promise<VoiceDraft>; cancel: () => Promise<void> };
/** Native Android uses its own AAC encoder, not WebView MediaRecorder. */
export async function startVoiceRecording(): Promise<VoiceRecording> {
  const id = crypto.randomUUID();
  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android") {
    try { await NativeVoice.start(); } catch (e) { throw new Error(e instanceof Error ? e.message : VOICE_PERMISSION_ERROR); }
    return {
      finish: async () => {
        const result = await NativeVoice.stop();
        const bytes = Uint8Array.from(atob(result.base64), c => c.charCodeAt(0));
        return { id, blob: new Blob([bytes], { type: "audio/mp4" }), duration: Math.min(300, result.duration) };
      },
      cancel: () => NativeVoice.cancel(),
    };
  }
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") throw new Error("Recording is not available on this device.");
  let stream: MediaStream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true }, video: false }); }
  catch { throw new Error(VOICE_PERMISSION_ERROR); }
  const mime = ["audio/mp4", "audio/webm;codecs=opus"].find(m => MediaRecorder.isTypeSupported(m));
  let recorder: MediaRecorder;
  try { recorder = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: 32000 }); }
  catch { stream.getTracks().forEach(t => t.stop()); throw new Error("This device could not start recording."); }
  const chunks: Blob[] = [];
  const start = Date.now();
  let failed = false;
  recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  recorder.onerror = () => { failed = true; };
  recorder.start(1000);
  const stop = () => new Promise<void>(resolve => {
    recorder.onstop = () => { stream.getTracks().forEach(t => t.stop()); resolve(); };
    if (recorder.state === "inactive") { stream.getTracks().forEach(t => t.stop()); resolve(); } else recorder.stop();
  });
  return {
    finish: async () => {
      await stop();
      if (failed) throw new Error("Recording was interrupted. Please try again.");
      return { id, blob: new Blob(chunks, { type: recorder.mimeType || mime || "audio/webm" }), duration: Math.min(300, Math.max(0.1, (Date.now() - start) / 1000)) };
    },
    cancel: stop,
  };
}
