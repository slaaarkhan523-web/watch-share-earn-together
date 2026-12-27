import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ compress: vi.fn(), upload: vi.fn() }));
vi.mock("@/lib/video-compression", () => ({ compressVideo: mocks.compress }));
vi.mock("@/lib/video-upload", () => ({ uploadVideo: mocks.upload }));
import { startUploadJob, retryUploadJob, useUploadJob } from "@/lib/upload-job";
function Status() { const job = useUploadJob(); return <p>{job.phase}:{job.progress}:{job.error}</p>; }
const file = new File(["video"], "test.mp4", { type: "video/mp4" });
const details = { title: "New video", description: "", category: "Entertainment", hashtags: [] };
beforeEach(() => { vi.clearAllMocks(); mocks.compress.mockResolvedValue(file); });
afterEach(cleanup);
it("continues after the screen unmounts and prevents double submissions", async () => {
  let finish: (() => void) | undefined;
  mocks.upload.mockImplementation(() => new Promise<void>(resolve => { finish = resolve; }));
  const view = render(<Status />);
  act(() => {
    expect(startUploadJob(file, 20, details)).toBe(true);
    expect(startUploadJob(file, 20, details)).toBe(false);
  });
  await screen.findByText("uploading:0:");
  view.unmount();
  await act(async () => { finish?.(); });
  render(<Status />);
  expect(screen.getByText("done:100:")).toBeInTheDocument();
  expect(mocks.compress).toHaveBeenCalledOnce();
  expect(mocks.upload).toHaveBeenCalledOnce();
});
it("retries with the same compressed file and upload attempt", async () => {
  mocks.upload.mockRejectedValueOnce(new Error("HTTP 503: retry")).mockResolvedValueOnce(undefined);
  render(<Status />);
  act(() => { startUploadJob(file, 20, details); });
  await screen.findByText("failed:0:HTTP 503: retry");
  act(() => { retryUploadJob(); });
  await waitFor(() => expect(screen.getByText("done:100:")).toBeInTheDocument());
  expect(mocks.compress).toHaveBeenCalledOnce();
  expect(mocks.upload.mock.calls[1]?.[4]).toBe(mocks.upload.mock.calls[0]?.[4]);
});