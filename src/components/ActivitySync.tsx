import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";
import { captureReferralCodeFromUrl, clearStoredReferralCode, getOrCreateDeviceId, getStoredReferralCode } from "@/lib/referral-client";

/** Records an app open and claims a stored invite code once signed in. */
export function ActivitySync() {
  const { user } = useApp();
  const done = useRef<string | null>(null);
  useEffect(() => { captureReferralCodeFromUrl(); }, []);
  useEffect(() => {
    if (!user || done.current === user.id) return;
    done.current = user.id;
    void (async () => {
      const deviceId = getOrCreateDeviceId();
      const code = getStoredReferralCode();
      if (code) {
        const { error } = await supabase.rpc("claim_referral", { p_code: code, p_device_id: deviceId });
        if (!error) clearStoredReferralCode();
      }
      const { error } = await supabase.rpc("touch_user_activity", { p_device_id: deviceId });
      if (error) throw error;
    })().catch(() => { done.current = null; });
  }, [user]);
  return null;
}
