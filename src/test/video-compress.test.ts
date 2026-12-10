import { describe, expect, it } from "vitest";
import { MAX_VIDEO_BYTES, scaledSize, targetVideoBitrate } from "@/lib/video-compress";

describe("upload video limits", () => {
  it("scales a 1080x1920 portrait video down to 720p", () => {
    expect(scaledSize(1080, 1920)).toEqual({ width: 720, height: 1280 });
  });
  it("leaves a video already at or below 720p unchanged", () => {
    expect(scaledSize(576, 1024)).toEqual({ width: 576, height: 1024 });
  });
  it("picks a bitrate that keeps a 60 second clip under 5 MB", () => {
    const bits = (targetVideoBitrate(60) + 96_000) * 60;
    expect(bits / 8).toBeLessThanOrEqual(MAX_VIDEO_BYTES);
  });
});
