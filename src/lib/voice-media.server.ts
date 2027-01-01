import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { deleteBunnyPhoto, PHOTO_CDN } from "./bunny-storage.server";
export function ownVoicePath(url: string, userId: string): string | null {
  const prefix = `${PHOTO_CDN}/voice/${userId}/`;
  if (!url.startsWith(prefix)) return null;
  const tail = url.slice(prefix.length);
  return /^[0-9a-f-]{36}\.(m4a|webm)$/.test(tail) ? `voice/${userId}/${tail}` : null;
}
/** Cleanup only queued rows belonging to this caller; bounded and retryable, no polling job. */
export async function cleanupVoiceMedia(admin: SupabaseClient<Database>, userId: string, id: string, chat: boolean): Promise<{ error?: string; more?: boolean }> {
  let q = admin.from("voice_media_cleanup").select("id,sender_id,audio_url").or(`sender_id.eq.${userId},recipient_id.eq.${userId}`).order("created_at").limit(20);
  if (!chat) q = q.eq("id", id);
  const { data, error } = await q;
  if (error) return { error: "Audio cleanup could not be loaded. Please retry." };
  for (const row of data ?? []) {
    const path = ownVoicePath(row.audio_url, row.sender_id);
    if (!path) return { error: "Audio file address is invalid. Please retry." };
    const gone = await deleteBunnyPhoto(path);
    if (!gone.ok) return { error: `Audio deletion failed (HTTP ${gone.status}): ${gone.body || "No connection"}. Please retry.` };
    const removed = await admin.from("voice_media_cleanup").delete().eq("id", row.id);
    if (removed.error) return { error: "Audio cleanup could not be saved. Please retry." };
  }
  return { more: chat && (data?.length ?? 0) === 20 };
}
