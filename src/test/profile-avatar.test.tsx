import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ProfileAvatarEditor } from "@/components/ProfileAvatarEditor";

const mocks = vi.hoisted(() => ({ upload: vi.fn(), display: vi.fn() }));
vi.mock("@/lib/avatar-client", () => ({
  uploadAvatar: mocks.upload,
  avatarDisplayUrl: mocks.display,
}));

beforeEach(() => { vi.clearAllMocks(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it("opens an image-only picker and refreshes the profile after uploading", async () => {
  let finishUpload: (() => void) | undefined;
  mocks.upload.mockReturnValue(new Promise<void>((resolve) => { finishUpload = resolve; }));
  const refreshed = vi.fn().mockResolvedValue(undefined);
  const inputClick = vi.spyOn(HTMLInputElement.prototype, "click").mockImplementation(() => {});
  render(<ProfileAvatarEditor userId="user-1" name="Ali" url={null} onUploaded={refreshed} />);

  fireEvent.click(screen.getByRole("button", { name: "Change profile photo" }));
  expect(inputClick).toHaveBeenCalledOnce();
  const input = screen.getByLabelText("Choose profile photo");
  expect(input).toHaveAttribute("accept", "image/*");
  const file = new File(["image"], "photo.png", { type: "image/png" });
  fireEvent.change(input, { target: { files: [file] } });

  expect(await screen.findByRole("status")).toHaveTextContent("Uploading photo…");
  expect(mocks.upload).toHaveBeenCalledWith("user-1", file);
  finishUpload?.();
  await waitFor(() => expect(refreshed).toHaveBeenCalledOnce());
  await waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());
});

it("shows the actual upload failure", async () => {
  mocks.upload.mockRejectedValue(new Error("The image could not be saved"));
  render(<ProfileAvatarEditor userId="user-1" name="Ali" url={null} onUploaded={vi.fn()} />);

  fireEvent.change(screen.getByLabelText("Choose profile photo"), {
    target: { files: [new File(["image"], "photo.png", { type: "image/png" })] },
  });
  expect(await screen.findByRole("alert")).toHaveTextContent("The image could not be saved");
});

it("loads a saved photo through its stable public address", async () => {
  mocks.display.mockResolvedValue("https://sidoo.app/api/public/avatar/user-1/saved.png");
  render(<ProfileAvatarEditor userId="user-1" name="Ali" url="user-1/saved.png" onUploaded={vi.fn()} />);

  expect(mocks.display).toHaveBeenCalledWith("user-1/saved.png");
  expect(await screen.findByRole("img", { name: "Profile photo" })).toHaveAttribute("src", "https://sidoo.app/api/public/avatar/user-1/saved.png");
});
