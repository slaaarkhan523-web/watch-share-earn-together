import { useCallback } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";

/** Claims today's streak Coins. Only claimed streaks and provider-verified rewarded ads mint Coins. */
export function useClaimStreak() {
  const { user, setAuthModalOpen, refreshProfile } = useApp();
  return useCallback(async () => {
    if (!user) { setAuthModalOpen(true); return { ok: false, coins: 0, message: "Sign in to claim your streak" }; }
    const { data, error } = await supabase.rpc("claim_daily_streak");
    if (error) { toast.error(error.message); return { ok: false, coins: 0, message: error.message }; }
    const result = z.object({ ok: z.boolean(), coins: z.number(), message: z.string() }).parse(data);
    await refreshProfile();
    if (result.ok) toast.success(result.message); else toast.info(result.message);
    return result;
  }, [user, setAuthModalOpen, refreshProfile]);
}
