import { describe, expect, it } from "vitest";
import { videoFit } from "@/lib/playback-rules";
import { SPLASH_LIMIT_MS, splashDone } from "@/lib/splash-rules";

describe("videos keep their shape", () => {
  it("shows wide and square videos whole, never cut", () => {
    expect(videoFit(1920, 1080)).toBe("contain");
    expect(videoFit(1080, 1080)).toBe("contain");
    expect(videoFit(1080, 1350)).toBe("contain");
  });
  it("lets tall 9:16 videos fill the screen", () => {
    expect(videoFit(1080, 1920)).toBe("cover");
    expect(videoFit(720, 1280)).toBe("cover");
  });
  it("shows a video whole until its shape is known", () => {
    expect(videoFit(0, 0)).toBe("contain");
  });
});

describe("opening screen closes by itself", () => {
  it("stays at least 1.5 to 2 seconds even when the app is ready", () => {
    expect(splashDone(1000, true)).toBe(false);
    expect(splashDone(1800, true)).toBe(true);
  });
  it("waits for the app to finish loading when that is later", () => {
    expect(splashDone(1800, false)).toBe(false);
    expect(splashDone(3000, true)).toBe(true);
  });
  it("never blocks the app forever", () => {
    expect(splashDone(SPLASH_LIMIT_MS, false)).toBe(true);
  });
});
