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
