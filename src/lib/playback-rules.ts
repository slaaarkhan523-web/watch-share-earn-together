export type ConnectionInfo = { effectiveType?: string; downlink?: number; saveData?: boolean };
export function allowVideoPreload(connection?: ConnectionInfo): boolean {
  return !connection?.saveData && !["slow-2g", "2g"].includes(connection?.effectiveType ?? "") && !(connection?.downlink !== undefined && connection.downlink < 0.75);
}
export function lowStartLevel(levels: { width: number; height: number; bitrate: number }[]): number {
  const candidates = levels.map((level, index) => ({ ...level, index, size: Math.min(level.width, level.height) }))
    .filter(level => level.size > 0 && level.size <= 360).sort((a, b) => a.bitrate - b.bitrate);
  return candidates[0]?.index ?? levels.reduce((best, level, index) => level.bitrate < (levels[best]?.bitrate ?? Infinity) ? index : best, 0);
}
export function videoThumbnail(src: string): string | undefined {
  return /\/playlist\.m3u8(?:\?|$)/i.test(src) ? src.replace(/playlist\.m3u8(?:\?.*)?$/i, "thumbnail.jpg") : undefined;
}
export const STREAM_RETRIES = 2;
export const PRELOAD_SECONDS = 3;
/** Tall videos (9:16 and narrower) fill the screen; every other shape is shown whole, never cut. */
export function videoFit(width: number, height: number): "cover" | "contain" {
  if (!(width > 0) || !(height > 0)) return "contain";
  return width / height <= 0.6 ? "cover" : "contain";
}
