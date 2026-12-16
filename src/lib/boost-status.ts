import { supabase } from "@/integrations/supabase/client";

/** The signed-in person's running promotions, read-only (used for the Boosted label). */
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
