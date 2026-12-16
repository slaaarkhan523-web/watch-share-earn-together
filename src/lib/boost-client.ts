import { supabase } from "@/integrations/supabase/client";

// Boosts are bought with Coins on the website through database functions that check the signed-in user.
export type BoostKind = "profile" | "post";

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
