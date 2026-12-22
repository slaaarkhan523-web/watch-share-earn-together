import { beforeEach, describe, expect, it, vi } from "vitest";
import { avatarDisplayUrl, avatarFileError, MAX_AVATAR_BYTES, uploadAvatar } from "@/lib/avatar-client";

const mocks = vi.hoisted(() => ({
  upload: vi.fn(),
  remove: vi.fn(),
  sign: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: { from: () => ({ upload: mocks.upload, remove: mocks.remove, createSignedUrl: mocks.sign }) },
    from: () => ({ update: mocks.update }),
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.update.mockReturnValue({ eq: mocks.eq });
  mocks.upload.mockResolvedValue({ error: null });
  mocks.remove.mockResolvedValue({ error: null });
  mocks.eq.mockResolvedValue({ error: null });
});

describe("profile photo uploads", () => {
  it("uses stable public photo addresses without requesting signed URLs", async () => {
    const path = "123e4567-e89b-42d3-a456-426614174000/123e4567-e89b-42d3-a456-426614174001.png";
    await expect(avatarDisplayUrl(path)).resolves.toBe(`/api/public/avatar/${path}`);
    await expect(avatarDisplayUrl("https://images.test/avatar.png")).resolves.toBe("https://images.test/avatar.png");
    expect(mocks.sign).not.toHaveBeenCalled();
  });

  it("accepts image files only and enforces the storage size limit", () => {
    expect(avatarFileError({ type: "text/plain", size: 100 })).toBe("Please choose an image file.");
    expect(avatarFileError({ type: "image/png", size: 0 })).toBe("This image is empty. Please choose another image.");
    expect(avatarFileError({ type: "image/png", size: MAX_AVATAR_BYTES + 1 })).toBe("Please choose an image smaller than 5 MB.");
    expect(avatarFileError({ type: "image/png", size: MAX_AVATAR_BYTES })).toBeNull();
  });

  it("stores the image in the user's folder and saves its permanent path", async () => {
    const file = new File(["image"], "photo.png", { type: "image/png" });
    const path = await uploadAvatar("user-1", file);

    expect(path).toMatch(/^user-1\/.+\.png$/);
    expect(mocks.upload).toHaveBeenCalledWith(path, file, { contentType: "image/png", upsert: false });
    expect(mocks.update).toHaveBeenCalledWith({ avatar_url: path });
    expect(mocks.eq).toHaveBeenCalledWith("id", "user-1");
  });

  it("shows the real storage error and does not update the profile", async () => {
    mocks.upload.mockResolvedValue({ error: { message: "Storage quota exceeded" } });
    const file = new File(["image"], "photo.png", { type: "image/png" });

    await expect(uploadAvatar("user-1", file)).rejects.toThrow("Storage quota exceeded");
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
