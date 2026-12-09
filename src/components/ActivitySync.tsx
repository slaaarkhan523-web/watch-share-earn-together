import { useEffect, useRef } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useApp } from "@/lib/app-context";
import { syncReferralActivity } from "@/lib/earning.functions";
import { captureReferralCodeFromUrl, clearStoredReferralCode, getOrCreateDeviceId, getStoredReferralCode } from "@/lib/referral-client";

/** Records an app open (keeps referrals active) and claims a stored referral code once signed in. */
export function ActivitySync() {
  const { user } = useApp();
  const sync = useServerFn(syncReferralActivity);
  const done = useRef<string | null>(null);
  useEffect(() => { captureReferralCodeFromUrl(); }, []);
  useEffect(() => {
    if (!user || done.current === user.id) return;
    done.current = user.id;
    void sync({ data: { referralCode: getStoredReferralCode(), deviceId: getOrCreateDeviceId() } })
      .then((r) => { if (r.claimStatus !== "not_provided") clearStoredReferralCode(); })
      .catch(() => { done.current = null; });
  }, [user, sync]);
  return null;
}
