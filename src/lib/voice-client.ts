import { supabase } from "@/integrations/supabase/client";
import type { ChatMessage } from "./chat-client";
import { voiceError, type VoiceDraft } from "./voice-rules";
const ORIGIN = import.meta.env.DEV ? "" : "https://sidoo.app";
async function authHeader(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error("Sign in to send a voice message.");
  return `Bearer ${data.session.access_token}`;
}
export async function sendVoice(peer: string, draft: VoiceDraft, progress: (n: number) => void): Promise<ChatMessage> {
  const invalid = voiceError(draft.blob.size, draft.duration);
  if (invalid) throw new Error(invalid);
  const authorization = await authHeader();
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${ORIGIN}/api/public/voice-message?peer=${encodeURIComponent(peer)}&id=${draft.id}&duration=${draft.duration}`);
    xhr.setRequestHeader("Authorization", authorization); xhr.setRequestHeader("Content-Type", draft.blob.type);
    xhr.timeout = 120000;
    xhr.upload.onprogress = e => { if (e.lengthComputable) progress(Math.round(e.loaded / e.total * 100)); };
    xhr.onerror = () => reject(new Error("No connection. Your recording is kept. Tap Retry."));
    xhr.ontimeout = () => reject(new Error("The upload took too long. Your recording is kept. Tap Retry."));
    xhr.onload = () => {
      let result: { message?: ChatMessage; error?: string } = {};
      try { result = JSON.parse(xhr.responseText); } catch { /* retain draft with status */ }
      if (xhr.status >= 200 && xhr.status < 300 && result.message) resolve(result.message);
      else reject(new Error(result.error || `Voice upload failed (HTTP ${xhr.status}). Tap Retry.`));
    };
    xhr.send(draft.blob);
  });
}
export async function markVoiceListened(id: string): Promise<void> {
  const { error } = await supabase.rpc("mark_voice_listened", { p_id: id });
  if (error) throw new Error(error.message);
}
export async function deleteVoiceMedia(action: "me" | "everyone" | "chat", id: string): Promise<void> {
  const authorization = await authHeader();
  let more = true;
  while (more) {
    const res = await fetch(`${ORIGIN}/api/public/voice-message`, { method: "DELETE", headers: { Authorization: authorization, "Content-Type": "application/json" }, body: JSON.stringify({ action, id }) });
    const result: { error?: string; more?: boolean } = await res.json();
    if (!res.ok) throw new Error(result.error || "Audio could not be deleted. Please retry.");
    more = result.more === true;
  }
}

/** Authorized waveform read avoids depending on the CDN's browser CORS settings. */
export async function readVoiceAudio(id: string, signal: AbortSignal): Promise<ArrayBuffer> {
  const authorization = await authHeader();
  const res = await fetch(`${ORIGIN}/api/public/voice-message?id=${encodeURIComponent(id)}`, { headers: { Authorization: authorization }, signal });
  if (!res.ok) throw new Error("Audio could not be read.");
  return res.arrayBuffer();
}
