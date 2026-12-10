import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Permanently removes the signed-in user's account and everything linked to it.
export const deleteMyAccount = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const id = context.userId;
  const { data: isAdmin } = await supabaseAdmin.rpc("has_role", { _user_id: id, _role: "admin" });
  if (isAdmin) throw new Error("The admin account cannot be deleted from the app.");
  const { data: files } = await supabaseAdmin.storage.from("videos").list(id, { limit: 1000 });
  if (files?.length) await supabaseAdmin.storage.from("videos").remove(files.map(f => `${id}/${f.name}`));
  const { data: paths } = await supabaseAdmin.from("videos").select("storage_path").eq("user_id", id).not("storage_path", "is", null).limit(1000);
  const extra = (paths ?? []).map(p => p.storage_path).filter((p): p is string => Boolean(p));
  if (extra.length) await supabaseAdmin.storage.from("videos").remove(extra);
  const { error: msgError } = await supabaseAdmin.from("messages").delete().or(`sender_id.eq.${id},recipient_id.eq.${id}`);
  if (msgError) throw new Error("Could not delete your account. Please try again.");
  await supabaseAdmin.from("ad_revenue_events").delete().eq("viewer_id", id);
  const { error } = await supabaseAdmin.auth.admin.deleteUser(id);
  if (error) throw new Error("Could not delete your account. Please try again.");
  return { ok: true };
});
