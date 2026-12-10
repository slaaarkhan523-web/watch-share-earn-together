// Browser-only: shrinks an uploaded video to at most 720p and about 5 MB before it is stored.
export const MAX_VIDEO_BYTES = 5 * 1024 * 1024;
export const MAX_SHORT_SIDE = 720;

/** Video bitrate (bits/s) that keeps a clip of this length under the size cap, leaving room for audio. */
export function targetVideoBitrate(durationSec: number, maxBytes = MAX_VIDEO_BYTES): number {
  const audio = 96_000;
  if (!(durationSec > 0)) return 1_500_000;
  const total = (maxBytes * 8 * 0.9) / durationSec;
  return Math.max(250_000, Math.min(2_000_000, Math.floor(total - audio)));
}

/** Output size that keeps the aspect ratio with the shorter side at most 720 px (even numbers). */
export function scaledSize(width: number, height: number, maxShort = MAX_SHORT_SIDE): { width: number; height: number } {
  const short = Math.min(width, height);
  const scale = short > maxShort ? maxShort / short : 1;
  const even = (n: number) => Math.max(2, Math.round((n * scale) / 2) * 2);
  return { width: even(width), height: even(height) };
}

export async function compressVideo(file: File): Promise<File> {
  const mb = await import("mediabunny");
  const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
  const track = await input.getPrimaryVideoTrack();
  if (!track) return file;
  const w = track.displayWidth;
  const h = track.displayHeight;
  if (file.size <= MAX_VIDEO_BYTES && Math.min(w, h) <= MAX_SHORT_SIDE) return file;
  const duration = await input.computeDuration();
  const size = scaledSize(w, h);
  const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }), target: new mb.BufferTarget() });
  const conversion = await mb.Conversion.init({
    input,
    output,
    video: { width: size.width, height: size.height, fit: "contain", bitrate: targetVideoBitrate(duration) },
    audio: { bitrate: 96_000 },
  });
  if (!conversion.isValid) return file;
  await conversion.execute();
  const buffer = output.target.buffer;
  if (!buffer || buffer.byteLength >= file.size) return file;
  return new File([buffer], file.name.replace(/\.[^.]+$/, "") + ".mp4", { type: "video/mp4" });
}
