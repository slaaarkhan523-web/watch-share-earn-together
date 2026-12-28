import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FeedPlayback } from "@/components/FeedPlayback";
const mocks = vi.hoisted(() => ({ configs: [] as Record<string, unknown>[], handlers: {} as Record<string, (...args: unknown[]) => void>, start: vi.fn(), stop: vi.fn(), destroy: vi.fn(), recover: vi.fn() }));
vi.mock("hls.js", () => ({ default: class {
  static isSupported() { return true; }
  static Events = { MANIFEST_PARSED: "manifest", ERROR: "error", FRAG_BUFFERED: "buffered" };
  static ErrorTypes = { MEDIA_ERROR: "media" };
  static DefaultConfig = { loader: class {}, manifestLoadPolicy: { default: {} }, fragLoadPolicy: { default: {} } };
  levels = [{ width: 720, height: 1280, bitrate: 3000000 }, { width: 198, height: 352, bitrate: 500000 }];
  startLevel = -1; nextAutoLevel = -1;
  constructor(public config: Record<string, unknown>) { mocks.configs.push(config); }
  on(name: string, handler: (...args: unknown[]) => void) { mocks.handlers[name] = handler; }
  loadSource() {} attachMedia() {}
  startLoad = mocks.start; stopLoad = mocks.stop; destroy = mocks.destroy; recoverMediaError = mocks.recover;
} }));
beforeEach(() => { vi.clearAllMocks(); mocks.configs.length = 0; mocks.handlers = {}; vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => {}); vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
it("starts in low adaptive quality and caps upcoming buffers, then resumes without replacing the player", async () => {
  const view = render(<FeedPlayback index={1} src="https://video.example/id/playlist.m3u8" active={false} warm />);
  await waitFor(() => expect(mocks.configs).toHaveLength(1));
  act(() => { mocks.handlers["manifest"]?.(); });
  expect(mocks.start).toHaveBeenCalledOnce();
  expect(mocks.configs[0]?.["maxBufferLength"]).toBe(3);
  expect(mocks.configs[0]?.["abrEwmaDefaultEstimate"]).toBe(350000);
  const media = view.getByTestId("feed-video");
  Object.defineProperty(media, "buffered", { value: { length: 1, end: () => 4 } });
  act(() => { mocks.handlers["buffered"]?.(); });
  expect(mocks.stop).toHaveBeenCalledOnce();
  view.rerender(<FeedPlayback index={1} src="https://video.example/id/playlist.m3u8" active warm={false} />);
  expect(mocks.configs).toHaveLength(1);
  expect(mocks.configs[0]?.["maxBufferLength"]).toBe(12);
  expect(mocks.destroy).not.toHaveBeenCalled();
  expect(mocks.start).toHaveBeenCalledTimes(2);
});
it("automatically retries twice before showing a fatal stream failure", async () => {
  const failed = vi.fn();
  render(<FeedPlayback index={0} src="https://video.example/id/playlist.m3u8" active onStreamFailed={failed} />);
  await waitFor(() => expect(mocks.handlers["error"]).toBeDefined());
  vi.useFakeTimers();
  act(() => { mocks.handlers["error"]?.("error", { fatal: true, type: "media" }); vi.advanceTimersByTime(1000); });
  expect(mocks.recover).toHaveBeenCalledTimes(1);
  expect(failed).not.toHaveBeenCalled();
  act(() => { mocks.handlers["error"]?.("error", { fatal: true, type: "media" }); vi.advanceTimersByTime(2000); });
  expect(mocks.recover).toHaveBeenCalledTimes(2);
  expect(failed).not.toHaveBeenCalled();
  act(() => { mocks.handlers["error"]?.("error", { fatal: true, type: "media" }); });
  expect(failed).toHaveBeenCalledOnce();
});