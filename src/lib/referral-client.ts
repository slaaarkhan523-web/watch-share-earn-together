const REFERRAL_KEY = "sidoo_referral_code";
const DEVICE_KEY = "sidoo_device_id";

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

export function getOrCreateDeviceId(): string {
  const existing = window.localStorage.getItem(DEVICE_KEY);
  if (existing && existing.length >= 16) return existing;
  const created = window.crypto.randomUUID();
  window.localStorage.setItem(DEVICE_KEY, created);
  return created;
}

/** Normalises a typed code (letter O is read as zero, codes are hex) and stores it for claiming after sign-in. */
export function storeReferralCode(raw: string): void {
  const code = raw.trim().toUpperCase().replace(/O/g, "0");
  if (/^[A-Z0-9_-]{3,32}$/.test(code)) window.localStorage.setItem(REFERRAL_KEY, code);
}
