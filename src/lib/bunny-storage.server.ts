// Bunny Storage calls for photo posts. Server-only: the storage password never leaves this file.
const ZONE = "sidoo-pictures";
const UPLOAD_BASE = `https://sg.storage.bunnycdn.com/${ZONE}`;
export const PHOTO_CDN = "https://sidoo-pictures.b-cdn.net";

const password = () => (process.env["BUNNY_STORAGE_PASSWORD"] ?? "").trim();
export const bunnyStorageReady = () => Boolean(password());

/** users/USER-ID/TIME.jpg */
export const photoPath = (userId: string, time: number) => `users/${userId}/${time}.jpg`;
export const photoCdnUrl = (path: string) => `${PHOTO_CDN}/${path}`;

/** Check before a sticker retry; uncertain storage responses must not cause a second PUT. */
export async function bunnyPhotoExists(path: string): Promise<boolean | null> {
  try {
    const res = await fetch(`${UPLOAD_BASE}/${path}`, { method: 'HEAD', headers: { AccessKey: password() } });
    return res.ok ? true : res.status === 404 ? false : null;
  } catch { return null; }
}

/** The storage path behind a saved photo link, only when it sits in this person's own folder. */
export function ownPhotoPath(url: string, userId: string): string | null {
  const prefix = `${PHOTO_CDN}/users/${userId}/`;
  if (!url.startsWith(prefix)) return null;
  const name = url.slice(prefix.length);
  return /^[0-9]+\.jpg$/.test(name) ? `users/${userId}/${name}` : null;
}

export type StorageResult = { ok: true } | { ok: false; status: number; body: string };

export async function putBunnyPhoto(path: string, bytes: ArrayBuffer): Promise<StorageResult> {
  let res: Response;
  try {
    res = await fetch(`${UPLOAD_BASE}/${path}`, { method: "PUT", headers: { AccessKey: password(), "Content-Type": "application/octet-stream" }, body: bytes });
  } catch (error) {
    console.error("Bunny Storage upload: no reply", error instanceof Error ? error.message : "");
    return { ok: false, status: 0, body: "" };
  }
  if (res.ok) return { ok: true };
  const body = await res.text().catch(() => "");
  console.error("Bunny Storage upload failed", res.status, body.slice(0, 500));
  return { ok: false, status: res.status, body };
}

/** A photo that is already gone counts as deleted, so a retry can finish. */
export async function deleteBunnyPhoto(path: string): Promise<StorageResult> {
  let res: Response;
  try {
    res = await fetch(`${UPLOAD_BASE}/${path}`, { method: "DELETE", headers: { AccessKey: password() } });
  } catch {
    return { ok: false, status: 0, body: "" };
  }
  if (res.ok || res.status === 404) return { ok: true };
  const body = await res.text().catch(() => "");
  console.error("Bunny Storage delete failed", res.status, body.slice(0, 500));
  return { ok: false, status: res.status, body };
}
