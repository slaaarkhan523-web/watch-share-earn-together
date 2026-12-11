export const SIDOO_STORE_URL = "https://play.google.com/store/apps/details?id=com.sidoo.app";
export const SIDOO_SHARE_TEXT = "Sidoo - TikTok jaisi Social App";

export function sidooSharePayload(referralCode?: string) {
  return {
    title: "Sidoo",
    text: referralCode ? `${SIDOO_SHARE_TEXT}\nReferral code: ${referralCode}` : SIDOO_SHARE_TEXT,
    url: SIDOO_STORE_URL,
  };
}

/** Returns false when the user dismisses the share sheet without sharing. */
export async function shareSidoo(referralCode?: string): Promise<"shared" | "copied" | "cancelled"> {
  const payload = sidooSharePayload(referralCode);
  if (navigator.share) {
    try { await navigator.share(payload); return "shared"; }
    catch (error) { if (error != null && typeof error === "object" && "name" in error && error.name === "AbortError") return "cancelled"; }
  }
  if (!navigator.clipboard) throw new Error("Sharing is unavailable in this browser. Open Sidoo in its own tab.");
  await navigator.clipboard.writeText(`${payload.text}\n${payload.url}`);
  return "copied";
}