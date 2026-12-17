const REFERRAL_KEY = "sidoo_referral_code";

export function captureReferralCodeFromUrl(): void {
  const code = new URLSearchParams(window.location.search).get("ref")?.trim().toUpperCase() ?? "";
  if (/^[A-Z0-9_-]{3,32}$/.test(code)) window.localStorage.setItem(REFERRAL_KEY, code);
}

export function getStoredReferralCode(): string {
  return window.localStorage.getItem(REFERRAL_KEY) ?? "";
}

export function clearStoredReferralCode(): void {
  window.localStorage.removeItem(REFERRAL_KEY);
}

/** Normalises a typed code (letter O is read as zero, codes are hex) and stores it for claiming after sign-in. */
export function storeReferralCode(raw: string): void {
  const code = raw.trim().toUpperCase().replace(/O/g, "0");
  if (/^[A-Z0-9_-]{3,32}$/.test(code)) window.localStorage.setItem(REFERRAL_KEY, code);
}
