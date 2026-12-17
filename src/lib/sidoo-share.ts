export const SIDOO_STORE_URL = "https://play.google.com/store/apps/details?id=com.sidoo.app";
export const SIDOO_SHARE_TEXT = "Sidoo - Short Video Social App";

/** `note` is an optional extra line added under the share text. */
export function sidooSharePayload(note?: string) {
  return {
    title: "Sidoo",
    text: note ? `${SIDOO_SHARE_TEXT}\n${note}` : SIDOO_SHARE_TEXT,
    url: SIDOO_STORE_URL,
  };
}

/** Returns false when the user dismisses the share sheet without sharing. */
export async function shareSidoo(note?: string): Promise<"shared" | "copied" | "cancelled"> {
  const payload = sidooSharePayload(note);
  if (navigator.share) {
    try { await navigator.share(payload); return "shared"; }
    catch (error) { if (error != null && typeof error === "object" && "name" in error && error.name === "AbortError") return "cancelled"; }
  }
  if (!navigator.clipboard) throw new Error("Sharing is unavailable in this browser. Open Sidoo in its own tab.");
  await navigator.clipboard.writeText(`${payload.text}\n${payload.url}`);
  return "copied";
}