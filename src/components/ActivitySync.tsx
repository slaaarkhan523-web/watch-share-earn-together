import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";
import { getOrCreateDeviceId } from "@/lib/device-id";
import { captureSignupCode, claimSignupCode } from "@surface/signup";

/** Records an app open once signed in (and, on the website, claims a code entered at sign-up). */
export function ActivitySync() {
  const { user } = useApp();
  const done = useRef<string | null>(null);
  useEffect(() => { captureSignupCode(); }, []);
  useEffect(() => {
    if (!user || done.current === user.id) return;
    done.current = user.id;
    void (async () => {
      const deviceId = getOrCreateDeviceId();
      await claimSignupCode(deviceId);
      const { error } = await supabase.rpc("touch_user_activity", { p_device_id: deviceId });
      if (error) throw error;
    })().catch(() => { done.current = null; });
  }, [user]);
  return null;
}
