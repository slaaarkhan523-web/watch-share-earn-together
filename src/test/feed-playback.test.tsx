import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FeedPlayback } from "@/components/FeedPlayback";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("For You playback controls", () => {
  it("toggles the media from the button and picture and reflects real pause events", () => {
    render(<FeedPlayback index={0} />);
    const media = screen.getByTestId("feed-video") as HTMLVideoElement;
    let paused = true;
    Object.defineProperty(media, "paused", { get: () => paused });
    const play = vi.spyOn(media, "play").mockImplementation(() => { paused = false; fireEvent.play(media); return Promise.resolve(); });
    const pause = vi.spyOn(media, "pause").mockImplementation(() => { paused = true; fireEvent.pause(media); });
    fireEvent.click(screen.getByRole("button", { name: "Play video" }));
    expect(play).toHaveBeenCalledOnce();
    expect(screen.queryByTestId("video-pause-indicator")).not.toBeInTheDocument();
    fireEvent.click(media);
    expect(pause).toHaveBeenCalledOnce();
    expect(media.dataset["userPaused"]).toBe("true");
    expect(screen.queryByTestId("video-pause-indicator")).not.toBeInTheDocument();
    fireEvent.click(media);
    expect(play).toHaveBeenCalledTimes(2);
    expect(media.dataset["userPaused"]).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Pause video" }));
    expect(pause).toHaveBeenCalledTimes(2);
  });

  it("tracks actual playback progress and handles unknown duration", () => {
    const onTimeUpdate = vi.fn();
    render(<FeedPlayback index={0} onTimeUpdate={onTimeUpdate} />);
    const media = screen.getByTestId("feed-video");
    Object.defineProperty(media, "duration", { configurable: true, value: 20 });
    Object.defineProperty(media, "currentTime", { configurable: true, value: 5 });
    fireEvent.timeUpdate(media);
    expect(screen.getByRole("slider", { name: "Video progress" })).toHaveValue("25");
    expect(onTimeUpdate).toHaveBeenCalledOnce();
    Object.defineProperty(media, "duration", { value: NaN });
    fireEvent.timeUpdate(media);
    expect(screen.getByRole("slider", { name: "Video progress" })).toHaveValue("0");
  });

  it("seeks to the requested position and opens at the current position", () => {
    const open = vi.fn();
    render(<FeedPlayback index={0} onOpen={open} />);
    const media = screen.getByTestId('feed-video') as HTMLVideoElement;
    Object.defineProperty(media, 'duration', { value: 20 });
    vi.spyOn(media, 'pause').mockImplementation(() => {});
    fireEvent.change(screen.getByRole('slider', { name: 'Video progress' }), { target: { value: '75' } });
    expect(media.currentTime).toBe(15);
    fireEvent.click(media);
    expect(open).toHaveBeenCalledWith(15);
  });

  it("keeps sound enabled on initial render, playback and subsequent videos", () => {
    const { rerender } = render(<FeedPlayback index={0} />);
    const media = screen.getByTestId("feed-video") as HTMLVideoElement;
    expect(media.muted).toBe(false);
    fireEvent.play(media);
    expect(media.muted).toBe(false);
    rerender(<FeedPlayback index={1} />);
    expect(media.muted).toBe(false);
  });
});