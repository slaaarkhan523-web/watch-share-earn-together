import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FeedPlayback } from "@/components/FeedPlayback";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("For You playback controls", () => {
  it("toggles the media from the button and picture and reflects real pause events", () => {
    render(<FeedPlayback index={0} muted onToggleSound={vi.fn()} />);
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
    expect(screen.getByTestId("video-pause-indicator")).toBeInTheDocument();
    fireEvent.click(media);
    expect(play).toHaveBeenCalledTimes(2);
    expect(media.dataset["userPaused"]).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Pause video" }));
    expect(pause).toHaveBeenCalledTimes(2);
  });

  it("tracks actual playback progress and handles unknown duration", () => {
    const onTimeUpdate = vi.fn();
    render(<FeedPlayback index={0} muted onToggleSound={vi.fn()} onTimeUpdate={onTimeUpdate} />);
    const media = screen.getByTestId("feed-video");
    Object.defineProperty(media, "duration", { configurable: true, value: 20 });
    Object.defineProperty(media, "currentTime", { configurable: true, value: 5 });
    fireEvent.timeUpdate(media);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "25");
    expect(onTimeUpdate).toHaveBeenCalledOnce();
    Object.defineProperty(media, "duration", { value: NaN });
    fireEvent.timeUpdate(media);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  });

  it("changes sound only through the sound control", () => {
    const onToggleSound = vi.fn();
    const { rerender } = render(<FeedPlayback index={0} muted onToggleSound={onToggleSound} />);
    expect((screen.getByTestId("feed-video") as HTMLVideoElement).muted).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Unmute" }));
    expect(onToggleSound).toHaveBeenCalledOnce();
    rerender(<FeedPlayback index={0} muted={false} onToggleSound={onToggleSound} />);
    expect((screen.getByTestId("feed-video") as HTMLVideoElement).muted).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: /^Mute$/ }));
    expect(onToggleSound).toHaveBeenCalledTimes(2);
  });
});