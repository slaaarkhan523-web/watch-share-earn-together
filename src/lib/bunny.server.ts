// Bunny Stream calls. Server-only: the library key never leaves this file's callers.
const API = "https://video.bunnycdn.com";

type BunnyConfig = { libraryId: string; apiKey: string; cdnHost: string };

export function bunnyConfig(): BunnyConfig | null {
  const libraryId = (process.env["BUNNY_LIBRARY_ID"] ?? "").trim();
  const apiKey = (process.env["BUNNY_API_KEY"] ?? "").trim();
  const cdnHost = (process.env["BUNNY_CDN_HOSTNAME"] ?? "").trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  return libraryId && apiKey && cdnHost ? { libraryId, apiKey, cdnHost } : null;
}

/** SHA256(libraryId + apiKey + expiration + videoId), hex: what Bunny's TUS endpoint checks. */
export async function tusSignature(libraryId: string, apiKey: string, expiration: number, videoId: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${libraryId}${apiKey}${expiration}${videoId}`));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export const playbackUrl = (cdnHost: string, videoId: string) => `https://${cdnHost}/${videoId}/playlist.m3u8`;

/** Names of the server settings that are empty; values are never reported. */
export function missingBunnySettings(): string[] {
  return ["BUNNY_LIBRARY_ID", "BUNNY_API_KEY", "BUNNY_CDN_HOSTNAME"].filter((name) => !(process.env[name] ?? "").trim());
}

export type BunnyCreated = { ok: true; videoId: string } | { ok: false; status: number; body: string };

export async function createBunnyVideo(cfg: BunnyConfig, title: string): Promise<BunnyCreated> {
  let res: Response;
  try {
    res = await fetch(`${API}/library/${cfg.libraryId}/videos`, {
      method: "POST",
      headers: { AccessKey: cfg.apiKey, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ title }),
    });
  } catch (error) {
    console.error("Bunny create video: no reply", error instanceof Error ? error.message : "");
    return { ok: false, status: 0, body: "" };
  }
  const text = await res.text().catch(() => "");
  if (!res.ok) {
    console.error("Bunny create video failed", res.status, text.slice(0, 500));
    return { ok: false, status: res.status, body: text };
  }
  let guid: unknown = null;
  try { const body: unknown = JSON.parse(text); guid = body != null && typeof body === "object" && "guid" in body ? body.guid : null; } catch { guid = null; }
  if (typeof guid === "string" && guid) return { ok: true, videoId: guid };
  console.error("Bunny create video returned no video id", res.status, text.slice(0, 500));
  return { ok: false, status: res.status, body: "The reply had no video id." };
}

export type BunnyVideo = { title: string; status: number; storageSize: number; length: number };

export async function getBunnyVideo(cfg: BunnyConfig, videoId: string): Promise<BunnyVideo | null> {
  const res = await fetch(`${API}/library/${cfg.libraryId}/videos/${videoId}`, { headers: { AccessKey: cfg.apiKey, Accept: "application/json" } });
  if (!res.ok) { console.error("Bunny get video failed", res.status, (await res.text().catch(() => "")).slice(0, 500)); return null; }
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return null;
  const num = (v: unknown) => (typeof v === "number" ? v : 0);
  return { title: typeof body["title"] === "string" ? body["title"] : "", status: num(body["status"]), storageSize: num(body["storageSize"]), length: num(body["length"]) };
}

export async function deleteBunnyVideo(cfg: BunnyConfig, videoId: string): Promise<boolean> {
  const res = await fetch(`${API}/library/${cfg.libraryId}/videos/${videoId}`, { method: "DELETE", headers: { AccessKey: cfg.apiKey } }).catch(() => null);
  return Boolean(res?.ok);
}
