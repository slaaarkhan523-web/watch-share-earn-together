import { supabase } from "@/integrations/supabase/client";
import { bunnyFailureMessage } from "@/lib/upload-rules";

// The packaged Android app has no server of its own; the upload is prepared by Sidoo's hosted
// backend and the file then goes straight from the phone to Bunny Stream.
const API_ORIGIN = import.meta.env.DEV ? "" : "https://sidoo.app";
const TUS_ENDPOINT = "https://video.bunnycdn.com/tusupload";

export type VideoDetails = { title: string; description: string; hashtags: string[]; category: string };
const CHUNK_BYTES = 5 * 1024 * 1024;
const RETRY_DELAYS = [0, 1000, 3000, 5000, 10000, 20000];
type Ticket = { videoId: string; libraryId: string; expiration: number; signature: string };
export type UploadAttempt = { requestId: string; ticket?: Ticket; uploadUrl?: string; transferred?: boolean; thumbnailUrl?: string };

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
  throw new Error(message || `${fallback} (HTTP ${response.status})`);
}

function isTicket(value: unknown): value is Ticket {
  if (value == null || typeof value !== "object") return false;
  const t = value as Record<string, unknown>;
  return typeof t["videoId"] === "string" && typeof t["libraryId"] === "string" && typeof t["expiration"] === "number" && typeof t["signature"] === "string";
}

/** Sends the file to Bunny Stream and then lists the video. Throws a readable message on any failure. */
export async function uploadVideo(file: File, seconds: number | null, details: VideoDetails, onProgress: (percent: number) => void, attempt: UploadAttempt = { requestId: crypto.randomUUID() }, onProcessing: () => void = () => {}): Promise<void> {
  const ticket = attempt.ticket ?? await call({ action: "create", requestId: attempt.requestId, title: details.title, bytes: file.size, seconds }, "Bunny Stream could not start the upload. Please try again.");
  if (!isTicket(ticket)) throw new Error("Bunny Stream could not start the upload. Please try again.");
  attempt.ticket = ticket;
  const tus = await import("tus-js-client");
  if (!attempt.transferred) await new Promise<void>((resolve, reject) => {
    const upload = new tus.Upload(file, {
      endpoint: TUS_ENDPOINT,
      ...(attempt.uploadUrl ? { uploadUrl: attempt.uploadUrl } : {}),
      // Sent in pieces, so a dropped connection resumes from the last piece instead of starting again.
      chunkSize: CHUNK_BYTES,
      retryDelays: RETRY_DELAYS,
      // Retry when the network drops or Bunny is busy; a refusal such as 401 or 403 is shown at once.
      onShouldRetry: (error) => {
        const status = error.originalResponse?.getStatus() ?? 0;
        return status === 0 || status === 409 || status === 423 || status === 429 || status >= 500;
      },
      storeFingerprintForResuming: false,
      headers: {
        AuthorizationSignature: ticket.signature,
        AuthorizationExpire: String(ticket.expiration),
        VideoId: ticket.videoId,
        LibraryId: ticket.libraryId,
      },
      metadata: { filetype: file.type || "video/mp4", title: details.title },
      onProgress: (sent, total) => onProgress(total > 0 ? Math.min(100, Math.round((sent / total) * 100)) : 0),
      onError: (error) => {
        if (upload.url) attempt.uploadUrl = upload.url;
        const reply = "originalResponse" in error ? error.originalResponse : null;
        const status = reply ? reply.getStatus() : null;
        const body = reply ? reply.getBody() : "";
        console.error("Bunny upload failed", { status, body, message: error.message });
        // Best effort: keeps the exact reason in the server log too.
        void call({ action: "report", videoId: ticket.videoId, status, detail: (body || error.message).slice(0, 1000) }, "").catch(() => undefined);
        reject(new Error(bunnyFailureMessage("The video could not be sent", status, body)));
      },
      onSuccess: () => { attempt.transferred = true; resolve(); },
    });
    upload.start();
  });
  onProgress(100);
  onProcessing();
  if (!attempt.thumbnailUrl) {
    const {data}=await supabase.auth.getSession();
    if(!data.session)throw new Error("Sign in to save a thumbnail.");
    const {saveUploadThumbnail}=await import('@/lib/thumbnails');
    attempt.thumbnailUrl=await saveUploadThumbnail(file,ticket.videoId,'post',data.session.access_token);
  }
  for (let tries = 0; tries < 120; tries += 1) {
    const result = await call({ action: "publish", videoId: ticket.videoId, expiration: ticket.expiration, signature: ticket.signature, thumbnailUrl: attempt.thumbnailUrl, ...details }, "The video was uploaded but could not be published. Please try again.");
    if (result && typeof result === "object" && "ok" in result && result.ok === true) return;
    await new Promise(resolve => setTimeout(resolve, 3000));
  }
  throw new Error("Bunny Stream is still preparing your video. Tap Retry to check again; your file will not be uploaded twice.");
}
