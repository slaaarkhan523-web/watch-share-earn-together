// Limits for a new video. Checked on the phone before anything is sent and again on the server.
export const MAX_UPLOAD_SECONDS = 180;
export const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;

export const TOO_LONG_MESSAGE = "This video is longer than 3 minutes. Please choose a shorter video.";
export const TOO_BIG_MESSAGE = "This video is larger than 100 MB. Please choose a smaller video.";

/** The message to show when a video may not be uploaded, or null when it is allowed. */
export function uploadBlockReason(seconds: number | null, bytes: number): string | null {
  if (seconds != null && seconds > MAX_UPLOAD_SECONDS) return TOO_LONG_MESSAGE;
  if (bytes > MAX_UPLOAD_BYTES) return TOO_BIG_MESSAGE;
  return null;
}

/** "#tag" list from free text. */
export function parseHashtags(text: string): string[] {
  return text.split(/[\s,]+/).map((t) => t.trim()).filter(Boolean).map((t) => (t.startsWith("#") ? t : `#${t}`));
}

// What the pickers offer. The screen never names these formats.
export const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";
export const VIDEO_ACCEPT = "video/mp4,video/quicktime,video/webm";
const PHOTO_TYPES = /^image\/(jpeg|png|webp)$/i;
const VIDEO_TYPES = /^video\/(mp4|quicktime|webm)$/i;
type Picked = { name: string; type: string };
// Some phones hand over a file with no type, so the file name decides then.
const matches = (file: Picked, types: RegExp, endings: RegExp) => (file.type ? types.test(file.type) : endings.test(file.name));
export const isAllowedPhoto = (file: Picked) => matches(file, PHOTO_TYPES, /\.(jpe?g|png|webp)$/i);
export const isAllowedVideo = (file: Picked) => matches(file, VIDEO_TYPES, /\.(mp4|mov|webm)$/i);

/** The exact reason a transfer to Bunny Stream failed: its HTTP status and reply, or a network failure. */
export function bunnyFailureMessage(step: string, status: number | null, body: string, service = "Bunny Stream"): string {
  if (!status) return `${step}: no reply from ${service} (network error). Check your internet and try again.`;
  const detail = body.replace(/\s+/g, " ").trim().slice(0, 300);
  return `${step}: ${service} answered HTTP ${status}${detail ? ` — ${detail}` : " with no details"}.`;
}

/** Photos are resized before upload so a large camera picture never crashes the app. */
export const PHOTO_MAX_WIDTH = 1920;
export const PHOTO_QUALITY = 0.8;
export const PHOTO_MAX_BYTES = 8 * 1024 * 1024;
export function photoTargetSize(width: number, height: number): { width: number; height: number } {
  if (!(width > 0) || !(height > 0)) return { width: 0, height: 0 };
  if (width <= PHOTO_MAX_WIDTH) return { width: Math.round(width), height: Math.round(height) };
  return { width: PHOTO_MAX_WIDTH, height: Math.max(1, Math.round((height * PHOTO_MAX_WIDTH) / width)) };
}
