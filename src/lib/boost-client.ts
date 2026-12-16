import { supabase } from "@/integrations/supabase/client";

// Boosts are bought with Coins through database functions that check the signed-in user,
// so they are called straight from the device (the Android bundle has no server of its own).
export type BoostKind = "profile" | "post";

export async function fetchMyBoosts(userId: string) {
  const { data, error } = await supabase
    .from("boosts")
    .select("id,kind,video_id,expires_at,cancelled_at")
    .eq("user_id", userId)
    .is("cancelled_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("expires_at", { ascending: false })
    .limit(2);
  if (error) throw new Error("Could not load boosts");
  return data ?? [];
}

export async function buyBoost(input: { kind: BoostKind; hours: number; videoId?: string }) {
  const { data, error } = await supabase.rpc("buy_boost", {
    p_kind: input.kind,
    p_hours: input.hours,
    ...(input.videoId ? { p_video_id: input.videoId } : {}),
  });
  if (error) throw new Error(error.message);
  return { id: data };
}

export async function cancelBoost(id: string) {
  const { error } = await supabase.rpc("cancel_boost", { p_id: id });
  if (error) throw new Error(error.message);
  return { ok: true };
}
