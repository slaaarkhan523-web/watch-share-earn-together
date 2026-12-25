import { beforeEach, describe, expect, it, vi } from "vitest";
import { publishPhotoPost, publishTextPost, textPostError } from "@/lib/post-client";

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), insert: vi.fn(), upload: vi.fn(), remove: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: { getUser: mocks.getUser },
  from: () => ({ insert: mocks.insert }),
  storage: { from: () => ({ upload: mocks.upload, remove: mocks.remove }) },
} }));
beforeEach(() => {
  vi.clearAllMocks();
  mocks.getUser.mockResolvedValue({ data: { user: { id: "person-1" } } });
  mocks.insert.mockResolvedValue({ error: null });
  mocks.upload.mockResolvedValue({ error: null });
  mocks.remove.mockResolvedValue({ error: null });
});
describe("Text and photo publishing", () => {
  it("requires nonempty text and allows up to 2000 characters", () => {
    expect(textPostError("   ")).toBe("Write something before posting.");
    expect(textPostError("a".repeat(2000))).toBeNull();
    expect(textPostError("a".repeat(2001))).toBe("Your post is too long.");
  });
  it("publishes trimmed text as a text post owned by the signed-in person", async () => {
    await publishTextPost("  Hello For You  ");
    expect(mocks.insert).toHaveBeenCalledWith({ user_id: "person-1", title: "Hello For You", video_url: "", post_type: "text" });
    expect(mocks.upload).not.toHaveBeenCalled();
  });
  it("requires sign-in before either kind of post is saved", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    await expect(publishTextPost("Hello")).rejects.toThrow("Sign in to publish a post.");
    await expect(publishPhotoPost(new File(["photo"], "photo.png", { type: "image/png" }))).rejects.toThrow("Sign in to publish a post.");
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.upload).not.toHaveBeenCalled();
  });
  it.each(["image/jpeg", "image/png", "image/webp"])("uploads %s into the owner's folder and saves the photo post", async (type) => {
    const file = new File(["photo"], "photo", { type });
    await publishPhotoPost(file);
    const path = mocks.upload.mock.calls[0]?.[0] as string;
    expect(path).toMatch(/^person-1\/[\w-]+\.(jpg|png|webp)$/);
    expect(mocks.upload).toHaveBeenCalledWith(path, file, { contentType: type, upsert: false });
    expect(mocks.insert).toHaveBeenCalledWith({ user_id: "person-1", title: "", video_url: "", storage_path: path, post_type: "photo" });
  });
  it("rejects unsupported and empty photos without uploading", async () => {
    await expect(publishPhotoPost(new File(["photo"], "photo.gif", { type: "image/gif" }))).rejects.toThrow("Please choose a photo.");
    await expect(publishPhotoPost(new File([], "photo.png", { type: "image/png" }))).rejects.toThrow("Please choose a photo.");
    expect(mocks.upload).not.toHaveBeenCalled();
  });
  it("shows the storage error and does not save a broken post", async () => {
    mocks.upload.mockResolvedValue({ error: { message: "Photo exceeds storage limit" } });
    await expect(publishPhotoPost(new File(["photo"], "photo.png", { type: "image/png" }))).rejects.toThrow("Photo exceeds storage limit");
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  it("removes the uploaded file when saving its post fails", async () => {
    mocks.insert.mockResolvedValue({ error: { message: "Post could not be saved" } });
    await expect(publishPhotoPost(new File(["photo"], "photo.png", { type: "image/png" }))).rejects.toThrow("Post could not be saved");
    expect(mocks.remove).toHaveBeenCalledWith([mocks.upload.mock.calls[0]?.[0]]);
  });
});