import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { VoiceMessage, stopVoicePlayback } from "@/components/chat/VoiceMessage";
import type { ChatMessage } from "@/lib/chat-client";
const listen = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock("@/lib/voice-client", () => ({ markVoiceListened: listen, readVoiceAudio: vi.fn() }));
vi.mock("@/components/chat/ChatAvatar", () => ({ ChatAvatar: () => <span>Avatar</span> }));
const sender = { id: "sender", display_name: "Sender", username: "sender", avatar_url: null };
const msg = (id: string) => ({ id, message_type: "voice", voice_url: `https://example.com/${id}.m4a`, voice_duration: 15, voice_listened_at: null }) as ChatMessage;
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (this: HTMLMediaElement) { Object.defineProperty(this, "paused", { value: false, configurable: true }); fireEvent.play(this); return Promise.resolve(); });
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(function (this: HTMLMediaElement) { Object.defineProperty(this, "paused", { value: true, configurable: true }); fireEvent.pause(this); });
});
afterEach(() => { stopVoicePlayback(); cleanup(); vi.restoreAllMocks(); });
it("sender and receiver can play, pause and replay; only recipient acknowledges listening", async () => {
  const { container, rerender } = render(<VoiceMessage message={msg("one")} sender={sender} mine={true} />);
  fireEvent.click(screen.getByRole("button", { name: "Play voice message" }));
  await screen.findByRole("button", { name: "Pause voice message" });
  const audio = container.querySelector("audio")!; audio.currentTime = 2; fireEvent.timeUpdate(audio);
  expect(listen).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Pause voice message" }));
  await screen.findByRole("button", { name: "Play voice message" });
  rerender(<VoiceMessage message={msg("one")} sender={sender} mine={false} />);
  fireEvent.click(screen.getByRole("button", { name: "Play voice message" })); fireEvent.timeUpdate(audio);
  await waitFor(() => expect(listen).toHaveBeenCalledWith("one"));
  await screen.findByLabelText("Voice listened");
});
it("waveform seeks forward/back and speed cycles 1x/1.5x/2x", () => {
  const { container } = render(<VoiceMessage message={msg("one")} sender={sender} mine={true} />);
  const audio = container.querySelector("audio")!;
  fireEvent.change(screen.getByRole("slider", { name: "Seek voice message" }), { target: { value: "12" } }); expect(audio.currentTime).toBe(12);
  fireEvent.change(screen.getByRole("slider", { name: "Seek voice message" }), { target: { value: "3" } }); expect(audio.currentTime).toBe(3);
  const button = screen.getByRole("button", { name: "Playback speed" });
  fireEvent.click(button); expect(audio.playbackRate).toBe(1.5); fireEvent.click(button); expect(audio.playbackRate).toBe(2); fireEvent.click(button); expect(audio.playbackRate).toBe(1);
});
it("starting another recording stops the first and leaving stops playback", async () => {
  const { container, unmount } = render(<><VoiceMessage message={msg("one")} sender={sender} mine={true} /><VoiceMessage message={msg("two")} sender={sender} mine={false} /></>);
  fireEvent.click(screen.getAllByRole("button", { name: "Play voice message" })[0]!);
  await screen.findByRole("button", { name: "Pause voice message" });
  fireEvent.click(screen.getByRole("button", { name: "Play voice message" }));
  await waitFor(() => expect(container.querySelectorAll("audio")[0]?.paused).toBe(true));
  const second = container.querySelectorAll("audio")[1]!; expect(second.paused).toBe(false);
  unmount(); expect(second.paused).toBe(true);
});

it("seeking a paused recording does not falsely mark it listened", () => {
  const { container } = render(<VoiceMessage message={msg("paused")} sender={sender} mine={false} />);
  const audio = container.querySelector("audio")!;
  fireEvent.change(screen.getByRole("slider", { name: "Seek voice message" }), { target: { value: "12" } });
  fireEvent.timeUpdate(audio);expect(listen).not.toHaveBeenCalled();
});
