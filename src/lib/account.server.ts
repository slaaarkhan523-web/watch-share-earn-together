// Permanently removes one account and everything linked to it. Callers verify the user first.
export async function deleteAccount(id: string): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: isAdmin } = await supabaseAdmin.rpc("has_role", { _user_id: id, _role: "admin" });
  if (isAdmin) return { ok: false, status: 403, error: "This account cannot be deleted here." };
  const { data: files } = await supabaseAdmin.storage.from("videos").list(id, { limit: 1000 });
  if (files?.length) await supabaseAdmin.storage.from("videos").remove(files.map((f) => `${id}/${f.name}`));
  const { data: paths } = await supabaseAdmin.from("videos").select("storage_path").eq("user_id", id).not("storage_path", "is", null).limit(1000);
  const extra = (paths ?? []).map((p) => p.storage_path).filter((p): p is string => Boolean(p));
  if (extra.length) await supabaseAdmin.storage.from("videos").remove(extra);
  const bunny = await import("@/lib/bunny.server");
  const cfg = bunny.bunnyConfig();
  const { data: streamed } = await supabaseAdmin.from("videos").select("bunny_video_id").eq("user_id", id).not("bunny_video_id", "is", null).limit(1000);
  if (cfg) for (const row of streamed ?? []) if (row.bunny_video_id) await bunny.deleteBunnyVideo(cfg, row.bunny_video_id);
  const { data: photos } = await supabaseAdmin.storage.from("chat-photos").list(id, { limit: 1000 });
  if (photos?.length) await supabaseAdmin.storage.from("chat-photos").remove(photos.map((f) => `${id}/${f.name}`));
  const { data: avatars } = await supabaseAdmin.storage.from("avatars").list(id, { limit: 1000 });
  if (avatars?.length) await supabaseAdmin.storage.from("avatars").remove(avatars.map((f) => `${id}/${f.name}`));
  const failed = { ok: false as const, status: 500, error: "Could not delete your account. Please try again." };
  const { error: msgError } = await supabaseAdmin.from("messages").delete().or(`sender_id.eq.${id},recipient_id.eq.${id}`);
  if (msgError) return failed;
  const { cleanupVoiceMedia } = await import("@/lib/voice-media.server");
  // Audio deletion stays retryable if the account has more than one bounded cleanup batch.
  const voiceClean = await cleanupVoiceMedia(supabaseAdmin, id, id, true);
  if (voiceClean.error || voiceClean.more) return { ok: false, status: 502, error: voiceClean.error || "Audio cleanup is in progress. Please retry account deletion." };
  const { cleanupChatMedia } = await import("@/lib/chat-media.server");
  const mediaClean = await cleanupChatMedia(supabaseAdmin, id, id, true);
  if (mediaClean.error || mediaClean.more) return { ok: false, status: 502, error: mediaClean.error || "Attachment cleanup is in progress. Please retry account deletion." };
  await supabaseAdmin.from("ad_revenue_events").delete().eq("viewer_id", id);
  const { error } = await supabaseAdmin.auth.admin.deleteUser(id);
  if (error) return failed;
  return { ok: true };
}
