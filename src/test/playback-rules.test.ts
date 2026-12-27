import { describe, expect, it } from "vitest";
import { allowVideoPreload, lowStartLevel, PRELOAD_SECONDS, STREAM_RETRIES, videoThumbnail } from "@/lib/playback-rules";
import { compressedDimensions, VIDEO_BITRATE } from "@/lib/video-compression";

describe("Slow-network video rules", () => {
  it("starts at the lowest available 240p/360p stream even when listed last", () => {
    expect(lowStartLevel([{ width: 360, height: 640, bitrate: 1000000 }, { width: 720, height: 1280, bitrate: 3000000 }, { width: 198, height: 352, bitrate: 500000 }])).toBe(2);
    expect(lowStartLevel([{ width: 720, height: 1280, bitrate: 3000000 }, { width: 360, height: 640, bitrate: 1000000 }])).toBe(1);
  });
  it("does not preload on very slow connections or when saving data", () => {
    for (const connection of [{ effectiveType: "2g" }, { effectiveType: "slow-2g" }, { downlink: 0.5 }, { saveData: true }]) expect(allowVideoPreload(connection)).toBe(false);
    expect(allowVideoPreload({ effectiveType: "4g", downlink: 2 })).toBe(true);
    expect(allowVideoPreload()).toBe(true);
  });
  it("limits ahead buffers to three seconds and retries to two", () => {
    expect(PRELOAD_SECONDS).toBe(3);
    expect(STREAM_RETRIES).toBe(2);
  });
  it("uses Bunny thumbnail addresses without inventing thumbnails for older files", () => {
    expect(videoThumbnail("https://test.b-cdn.net/id/playlist.m3u8")).toBe("https://test.b-cdn.net/id/thumbnail.jpg");
    expect(videoThumbnail("https://example.com/old.mp4")).toBeUndefined();
  });
  it("compresses portrait and landscape to at most 720p without upscaling", () => {
    expect(compressedDimensions(1080, 1920)).toEqual({ width: 720, height: 1280 });
    expect(compressedDimensions(1920, 1080)).toEqual({ width: 1280, height: 720 });
    expect(compressedDimensions(360, 640)).toEqual({ width: 360, height: 640 });
    const bytes = (VIDEO_BITRATE + 96000) * 20 / 8;
    expect(bytes).toBeGreaterThan(3000000);
    expect(bytes).toBeLessThan(5000000);
  });
});