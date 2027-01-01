import { beforeEach, describe, expect, it, vi } from "vitest";
import { publishPhotoPost, publishTextPost, textPostError } from "@/lib/post-client";

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), getSession: vi.fn(), insert: vi.fn(), upload: vi.fn(), compress: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: { getUser: mocks.getUser, getSession: mocks.getSession },
  from: () => ({ insert: mocks.insert }),
  storage: { from: () => ({ upload: mocks.upload }) },
} }));
vi.mock("@/lib/photo-compress", () => ({ compressPhoto: mocks.compress }));
const small = new Blob(["small"], { type: "image/jpeg" });
const reply = (body: unknown, status: number) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
beforeEach(() => {
  vi.clearAllMocks();
  mocks.getUser.mockResolvedValue({ data: { user: { id: "person-1" } } });
  mocks.getSession.mockResolvedValue({ data: { session: { access_token: "token-1" } } });
  mocks.insert.mockResolvedValue({ error: null });
  mocks.compress.mockResolvedValue(small);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply({ ok: true }, 200)));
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
    expect(fetch).not.toHaveBeenCalled();
  });
  it("requires sign-in before either kind of post is saved", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    mocks.getSession.mockResolvedValue({ data: { session: null } });
    await expect(publishTextPost("Hello")).rejects.toThrow("Sign in to publish a post.");
    await expect(publishPhotoPost(new File(["photo"], "photo.png", { type: "image/png" }))).rejects.toThrow("Sign in to publish a post.");
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });
  it.each(["image/jpeg", "image/png", "image/webp"])("compresses %s and sends only the compressed photo to the backend, never to Lovable Storage", async (type) => {
    const file = new File(["photo"], "photo", { type });
    await publishPhotoPost(file);
    expect(mocks.compress).toHaveBeenCalledWith(file);
    expect(fetch).toHaveBeenCalledWith("/api/public/photo-upload", { method: "POST", headers: { Authorization: "Bearer token-1", "Content-Type": "image/jpeg" }, body: small });
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  it("rejects unsupported and empty photos without uploading", async () => {
    await expect(publishPhotoPost(new File(["photo"], "photo.gif", { type: "image/gif" }))).rejects.toThrow("Please choose a photo.");
    await expect(publishPhotoPost(new File([], "photo.png", { type: "image/png" }))).rejects.toThrow("Please choose a photo.");
    expect(fetch).not.toHaveBeenCalled();
  });
  it("shows the exact upload error from the backend", async () => {
    vi.mocked(fetch).mockResolvedValue(reply({ error: "The photo could not be uploaded: Bunny Storage answered HTTP 401 — Unauthorized." }, 502));
    await expect(publishPhotoPost(new File(["photo"], "photo.png", { type: "image/png" }))).rejects.toThrow("The photo could not be uploaded: Bunny Storage answered HTTP 401 — Unauthorized.");
  });
  it("reports a lost connection and can be retried", async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const file = new File(["photo"], "photo.png", { type: "image/png" });
    await expect(publishPhotoPost(file)).rejects.toThrow("No connection. Check your internet and try again.");
    await expect(publishPhotoPost(file)).resolves.toBeUndefined();
  });
});
