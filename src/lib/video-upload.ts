import { supabase } from "@/integrations/supabase/client";

// The packaged Android app has no server of its own; the upload is prepared by Sidoo's hosted
// backend and the file then goes straight from the phone to Bunny Stream.
const API_ORIGIN = import.meta.env.DEV ? "" : "https://sidoo.app";
const TUS_ENDPOINT = "https://video.bunnycdn.com/tusupload";

export type VideoDetails = { title: string; description: string; hashtags: string[]; category: string };
type Ticket = { videoId: string; libraryId: string; expiration: number; signature: string };

/** Length of a chosen video in seconds, or null when the phone cannot read it. */
export function readVideoSeconds(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const probe = document.createElement("video");
    const url = URL.createObjectURL(file);
    const done = (value: number | null) => { clearTimeout(timer); URL.revokeObjectURL(url); probe.removeAttribute("src"); resolve(value); };
    const timer = setTimeout(() => done(null), 8000);
    probe.preload = "metadata";
    probe.onloadedmetadata = () => done(Number.isFinite(probe.duration) && probe.duration > 0 ? probe.duration : null);
    probe.onerror = () => done(null);
    probe.src = url;
  });
}

async function call(body: Record<string, unknown>, fallback: string): Promise<unknown> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Sign in to upload a video.");
  let response: Response;
  try {
    response = await fetch(`${API_ORIGIN}/api/public/video-upload`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("No connection. Check your internet and try again.");
  }
  const result: unknown = await response.json().catch(() => null);
  if (response.ok && result != null) return result;
  const message = result != null && typeof result === "object" && "error" in result && typeof result.error === "string" ? result.error : "";
  throw new Error(message || fallback);
}

function isTicket(value: unknown): value is Ticket {
  if (value == null || typeof value !== "object") return false;
  const t = value as Record<string, unknown>;
  return typeof t["videoId"] === "string" && typeof t["libraryId"] === "string" && typeof t["expiration"] === "number" && typeof t["signature"] === "string";
}

/** Sends the file to Bunny Stream and then lists the video. Throws a readable message on any failure. */
export async function uploadVideo(file: File, seconds: number | null, details: VideoDetails, onProgress: (percent: number) => void): Promise<void> {
  const ticket = await call({ action: "create", title: details.title, bytes: file.size, seconds }, "Bunny Stream could not start the upload. Please try again.");
  if (!isTicket(ticket)) throw new Error("Bunny Stream could not start the upload. Please try again.");
  const tus = await import("tus-js-client");
  await new Promise<void>((resolve, reject) => {
    const upload = new tus.Upload(file, {
      endpoint: TUS_ENDPOINT,
      retryDelays: [0, 3000, 5000, 10000],
      storeFingerprintForResuming: false,
      headers: {
        AuthorizationSignature: ticket.signature,
        AuthorizationExpire: String(ticket.expiration),
        VideoId: ticket.videoId,
        LibraryId: ticket.libraryId,
      },
      metadata: { filetype: file.type || "video/mp4", title: details.title },
      onProgress: (sent, total) => onProgress(total > 0 ? Math.min(100, Math.round((sent / total) * 100)) : 0),
      onError: () => reject(new Error("The video upload to Bunny Stream failed. Check your internet and try again.")),
      onSuccess: () => resolve(),
    });
    upload.start();
  });
  onProgress(100);
  await call({ action: "publish", videoId: ticket.videoId, expiration: ticket.expiration, signature: ticket.signature, ...details }, "The video was uploaded but could not be published. Please try again.");
}
