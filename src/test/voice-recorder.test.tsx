import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { VoiceRecorder } from "@/components/chat/VoiceRecorder";
const m = vi.hoisted(() => ({ start: vi.fn(), finish: vi.fn(), cancel: vi.fn(), send: vi.fn(), store: vi.fn() }));
vi.mock("@/lib/voice-recording", () => ({ startVoiceRecording: m.start }));
vi.mock("@/lib/voice-client", () => ({ sendVoice: m.send }));
vi.mock("@/lib/voice-drafts", () => ({ voiceDraftStore: m.store }));
const draft = { id: "test", blob: new Blob(["audio"], { type: "audio/mp4" }), duration: 15 };
beforeEach(() => { vi.clearAllMocks(); m.start.mockResolvedValue({ finish: m.finish, cancel: m.cancel }); m.finish.mockResolvedValue(draft); m.cancel.mockResolvedValue(undefined); m.store.mockResolvedValue(null); m.send.mockResolvedValue({ id: "saved" }); });
afterEach(() => { cleanup(); vi.useRealTimers(); });
it("tap starts, send uploads and failed upload keeps the same recording for Retry", async () => {
  m.send.mockRejectedValueOnce(new Error("Bunny HTTP 503: Busy")); const onSent = vi.fn();
  render(<VoiceRecorder me="me" peer="peer" disabled={false} onBusy={() => {}} onSent={onSent} />);
  fireEvent.click(screen.getByRole("button", { name: "Record voice message" }));
  await screen.findByLabelText("Recording"); expect(screen.getByText("Slide to cancel")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Send voice message" }));
  await screen.findByText("Bunny HTTP 503: Busy"); expect(m.store).toHaveBeenCalledWith("me:peer", draft);
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await waitFor(() => expect(onSent).toHaveBeenCalledWith({ id: "saved" })); expect(m.finish).toHaveBeenCalledTimes(1);
  expect(m.send).toHaveBeenLastCalledWith("peer", draft, expect.any(Function));
});
it("cancel stops recording without sending", async () => {
  render(<VoiceRecorder me="me" peer="peer" disabled={false} onBusy={() => {}} onSent={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: "Record voice message" })); await screen.findByLabelText("Recording");
  fireEvent.click(screen.getByRole("button", { name: "Cancel voice message" }));
  await waitFor(() => expect(m.cancel).toHaveBeenCalled()); expect(m.send).not.toHaveBeenCalled();
});
it("permission denial shows the requested message and does not send", async () => {
  m.start.mockRejectedValue(new Error("Microphone permission is needed to send voice messages"));
  render(<VoiceRecorder me="me" peer="peer" disabled={false} onBusy={() => {}} onSent={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: "Record voice message" }));
  await screen.findByRole("alert"); expect(screen.getByRole("alert")).toHaveTextContent("Microphone permission is needed to send voice messages"); expect(m.send).not.toHaveBeenCalled();
});
it("automatically stops and sends at five minutes", async () => {
  vi.useFakeTimers(); render(<VoiceRecorder me="me" peer="peer" disabled={false} onBusy={() => {}} onSent={() => {}} />);
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Record voice message" })); });
  await act(async () => { await vi.advanceTimersByTimeAsync(300000); });
  expect(m.finish).toHaveBeenCalledTimes(1); expect(m.send).toHaveBeenCalledTimes(1);
});
