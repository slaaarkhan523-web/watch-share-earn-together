const DEVICE_KEY = "sidoo_device_id";

/** A random per-install identifier, used to recognise repeat sign-ups from one device. */
export function getOrCreateDeviceId(): string {
  const existing = window.localStorage.getItem(DEVICE_KEY);
  if (existing && existing.length >= 16) return existing;
  const created = window.crypto.randomUUID();
  window.localStorage.setItem(DEVICE_KEY, created);
  return created;
}
