import { useState } from "react";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { captureReferralCodeFromUrl, clearStoredReferralCode, getStoredReferralCode, storeReferralCode } from "@/lib/referral-client";

/** Website sign-up accepts an optional referral code; it is kept until the new account claims it. */
export function useSignupCode() {
  const [code, setCode] = useState(() => (typeof window === "undefined" ? "" : getStoredReferralCode()));
  return {
    field: <Input placeholder="Referral Code (optional)" aria-label="Referral Code" value={code} maxLength={32} onChange={(e) => setCode(e.target.value.toUpperCase())} />,
    commit: () => { if (code.trim()) storeReferralCode(code); },
  };
}

export function captureSignupCode(): void { captureReferralCodeFromUrl(); }

export async function claimSignupCode(deviceId: string): Promise<void> {
  const code = getStoredReferralCode();
  if (!code) return;
  const { error } = await supabase.rpc("claim_referral", { p_code: code, p_device_id: deviceId });
  if (!error) clearStoredReferralCode();
}
