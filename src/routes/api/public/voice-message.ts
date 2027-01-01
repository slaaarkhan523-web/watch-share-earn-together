import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { z } from "zod";
import { VOICE_MAX_BYTES, voiceError } from "@/lib/voice-rules";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS", "Access-Control-Allow-Headers": "authorization, content-type", "Cache-Control": "no-store" };
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: CORS });
async function caller(request: Request) {
  const token = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const db = createClient<Database>(process.env["SUPABASE_URL"] ?? "", process.env["SUPABASE_PUBLISHABLE_KEY"] ?? "", { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data, error } = await db.auth.getUser(token);
  return error || !data.user ? null : { db, userId: data.user.id };
}
export const Route = createFileRoute("/api/public/voice-message")({ server: { handlers: {
  OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
  GET: async ({ request }) => {
    const auth = await caller(request);
    if (!auth) return json({ error: "Sign in to listen." }, 401);
    const id = z.string().uuid().safeParse(new URL(request.url).searchParams.get("id"));
    if (!id.success) return json({ error: "Invalid message." }, 400);
    const { data: message } = await auth.db.from("messages").select("voice_url,sender_id,recipient_id,deleted_for_everyone_at").eq("id", id.data).maybeSingle();
    if (!message?.voice_url || message.deleted_for_everyone_at || (message.sender_id !== auth.userId && message.recipient_id !== auth.userId)) return json({ error: "Audio is unavailable." }, 404);
    const { ownVoicePath } = await import("@/lib/voice-media.server");
    if (!ownVoicePath(message.voice_url, message.sender_id)) return json({ error: "Audio is unavailable." }, 404);
    let upstream: Response;
    try { upstream = await fetch(message.voice_url); } catch { return json({ error: "Audio could not load. Please retry." }, 502); }
    if (!upstream.ok) return json({ error: `Audio could not load (HTTP ${upstream.status}). Please retry.` }, 502);
    return new Response(upstream.body, { headers: { ...CORS, "Content-Type": upstream.headers.get("content-type") ?? "audio/mp4" } });
  },
  POST: async ({ request }) => {
    const auth = await caller(request);
    if (!auth) return json({ error: "Sign in to send a voice message." }, 401);
    const params = Object.fromEntries(new URL(request.url).searchParams);
    const parsed = z.object({ peer: z.string().uuid(), id: z.string().uuid(), duration: z.coerce.number().positive().max(300) }).safeParse(params);
    if (!parsed.success || parsed.data.peer === auth.userId) return json({ error: "Invalid voice message." }, 400);
    const { peer, id, duration } = parsed.data;
    const { data: existing } = await auth.db.from("messages").select("*").eq("sender_id", auth.userId).eq("voice_request_id", id).maybeSingle();
    if (existing) return existing.recipient_id === peer ? json({ message: existing }) : json({ error: "Invalid recording reference." }, 409);
    const mime = (request.headers.get("content-type") ?? "").split(";")[0];
    if (mime !== "audio/mp4" && mime !== "audio/webm") return json({ error: "This recording format is not supported." }, 400);
    if (Number(request.headers.get("content-length") ?? 0) > VOICE_MAX_BYTES) return json({ error: "This recording is too large." }, 413);
    const reader = request.body?.getReader();
    if (!reader) return json({ error: "Please record a voice message." }, 400);
    const chunks: Uint8Array[] = []; let length = 0;
    try {
      while (true) {
        const part = await reader.read(); if (part.done) break;
        length += part.value.byteLength;
        if (length > VOICE_MAX_BYTES) { await reader.cancel(); return json({ error: "This recording is too large." }, 413); }
        chunks.push(part.value);
      }
    } catch { return json({ error: "The upload was interrupted. Your recording is kept. Tap Retry." }, 400); }
    const buffer = new Uint8Array(length); let offset = 0;
    for (const part of chunks) { buffer.set(part, offset); offset += part.byteLength; }
    const bytes = buffer.buffer;
    const invalid = voiceError(bytes.byteLength, duration);
    if (invalid) return json({ error: invalid }, 400);
    const magic = new Uint8Array(bytes);
    const m4a = magic.length > 12 && String.fromCharCode(...magic.slice(4, 8)) === "ftyp";
    const webm = magic[0] === 0x1a && magic[1] === 0x45 && magic[2] === 0xdf && magic[3] === 0xa3;
    if (mime === "audio/mp4" ? !m4a : !webm) return json({ error: "This recording could not be read." }, 400);
    // Recipient visibility and blocking are also enforced by the existing messages INSERT policy.
    const { data: recipient, error: recipientError } = await auth.db.from("profiles_public").select("id").eq("id", peer).maybeSingle();
    if (recipientError || !recipient) return json({ error: "You cannot send a message to this person." }, 403);
    const storage = await import("@/lib/bunny-storage.server");
    if (!storage.bunnyStorageReady()) return json({ error: "Voice uploads are unavailable. Missing server setting: BUNNY_STORAGE_PASSWORD." }, 503);
    const path = `voice/${auth.userId}/${id}.${mime === "audio/mp4" ? "m4a" : "webm"}`;
    const stored = await storage.putBunnyPhoto(path, bytes);
    if (!stored.ok) return json({ error: `Voice upload failed (HTTP ${stored.status}): ${stored.body || "No connection"}. Your recording is kept. Tap Retry.` }, 502);
    const { data: message, error } = await auth.db.from("messages").insert({ sender_id: auth.userId, recipient_id: peer, content: "🎤 Voice message", message_type: "voice", voice_url: storage.photoCdnUrl(path), voice_duration: duration, voice_request_id: id }).select().single();
    if (error) {
      const { data: saved } = await auth.db.from("messages").select("*").eq("sender_id", auth.userId).eq("voice_request_id", id).maybeSingle();
      if (saved) return json({ message: saved });
      // Keep the file at this retry reference until the save can be retried; never delete a possibly committed recording.
      return json({ error: `Voice message could not be saved: ${error.message}. Your recording is kept. Tap Retry.` }, 500);
    }
    return json({ message });
  },
  DELETE: async ({ request }) => {
    const auth = await caller(request);
    if (!auth) return json({ error: "Sign in to delete a message." }, 401);
    const input = z.object({ action: z.enum(["me", "everyone", "chat"]), id: z.string().uuid() }).safeParse(await request.json().catch(() => null));
    if (!input.success) return json({ error: "Invalid delete request." }, 400);
    const { action, id } = input.data;
    if (action === "everyone") {
      const { data: row } = await auth.db.from("messages").select("sender_id").eq("id", id).maybeSingle();
      if (row && row.sender_id !== auth.userId) return json({ error: "Only the sender can delete for everyone." }, 403);
    }
    const result = action === "chat" ? await auth.db.rpc("delete_chat", { p_peer: id }) : action === "everyone" ? await auth.db.rpc("delete_chat_message_for_everyone", { p_id: id }) : await auth.db.rpc("delete_chat_message", { p_id: id });
    if (result.error) return json({ error: result.error.message }, 400);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { cleanupVoiceMedia } = await import("@/lib/voice-media.server");
    const clean = await cleanupVoiceMedia(supabaseAdmin, auth.userId, id, action === "chat");
    if (clean.error) return json(clean, 502);
    const { cleanupChatMedia } = await import("@/lib/chat-media.server");
    const mediaClean = await cleanupChatMedia(supabaseAdmin, auth.userId, id, action === "chat");
    if (mediaClean.error) return json(mediaClean, 502);
    return json({ ok: true, more: Boolean(clean.more || mediaClean.more) });
  },
} } });
