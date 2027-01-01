// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { Route } from "@/routes/api/public/photo-upload";
import { ownPhotoPath } from "@/lib/bunny-storage.server";
import { removeOwnedVideo } from "@/lib/video-delete.server";
import { PHOTO_MAX_BYTES, photoTargetSize } from "@/lib/upload-rules";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

const USER = "123e4567-e89b-42d3-a456-426614174000";
const mocks = vi.hoisted(() => ({ insert: vi.fn(), signedIn: true, limit: 0, today: 0 }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({
  auth: { getUser: async () => (mocks.signedIn ? { data: { user: { id: "123e4567-e89b-42d3-a456-426614174000" } }, error: null } : { data: { user: null }, error: { message: "bad token" } }) },
  rpc: async () => ({ data: [{ post_type: "photo", remaining: mocks.limit > 0 ? Math.max(0,mocks.limit-mocks.today) : 1 }], error: null }),
  from: () => {
    const chain = { select: () => chain, eq: () => chain, gte: async () => ({ count: mocks.today }), maybeSingle: async () => ({ data: { daily_upload_limit: mocks.limit } }), insert: mocks.insert };
    return chain;
  },
}) }));
const handlers = Route.options.server?.handlers;
if (!handlers || typeof handlers === "function" || typeof handlers.POST !== "function") throw new Error("Expected photo POST handler");
const post = handlers.POST;
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const send = async (body: Uint8Array = JPEG, headers: Record<string, string> = { authorization: "Bearer test" }) =>
  await post({ request: new Request("https://example.com/api/public/photo-upload", { method: "POST", headers, body: body.buffer as ArrayBuffer }) } as never) as Response;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.signedIn = true; mocks.limit = 0; mocks.today = 0;
  mocks.insert.mockResolvedValue({ error: null });
  vi.stubEnv("BUNNY_STORAGE_PASSWORD", "test-only-password");
  vi.spyOn(Date, "now").mockReturnValue(1800000000000);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 201 })));
});

it("stores the photo at users/USER-ID/TIME.jpg with the password header and saves the CDN link", async () => {
  const res = await send();
  const url = `https://sidoo-pictures.b-cdn.net/users/${USER}/1800000000000.jpg`;
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ ok: true, url });
  expect(fetch).toHaveBeenCalledWith(`https://sg.storage.bunnycdn.com/sidoo-pictures/users/${USER}/1800000000000.jpg`, expect.objectContaining({ method: "PUT", headers: expect.objectContaining({ AccessKey: "test-only-password" }) }));
  expect(mocks.insert).toHaveBeenCalledWith({ user_id: USER, title: "", video_url: url, post_type: "photo" });
});
it("refuses signed-out callers before touching Bunny", async () => {
  expect((await send(JPEG, {})).status).toBe(401);
  mocks.signedIn = false;
  expect((await send()).status).toBe(401);
  expect(fetch).not.toHaveBeenCalled();
  expect(mocks.insert).not.toHaveBeenCalled();
});
it("refuses files that are not photos and photos that are too large", async () => {
  expect((await send(new Uint8Array([1, 2, 3, 4]))).status).toBe(400);
  const big = new Uint8Array(PHOTO_MAX_BYTES + 1); big.set(JPEG);
  expect((await send(big)).status).toBe(413);
  expect(fetch).not.toHaveBeenCalled();
});
it("returns Bunny's exact status and reply, and saves no post", async () => {
  vi.mocked(fetch).mockResolvedValue(new Response('{"Message":"Unauthorized"}', { status: 401 }));
  const res = await send();
  expect(res.status).toBe(502);
  expect(await res.json()).toEqual({ error: 'The photo could not be uploaded: Bunny Storage answered HTTP 401 — {"Message":"Unauthorized"}.' });
  expect(mocks.insert).not.toHaveBeenCalled();
});
it("names the missing setting without storing anything", async () => {
  vi.stubEnv("BUNNY_STORAGE_PASSWORD", "");
  const res = await send();
  expect(res.status).toBe(503);
  expect(JSON.stringify(await res.json())).toContain("BUNNY_STORAGE_PASSWORD");
  expect(fetch).not.toHaveBeenCalled();
});
it("removes the stored photo when the post cannot be saved", async () => {
  mocks.insert.mockResolvedValue({ error: { code: "P0001", message: "Aaj ki limit khatam ho gay" } });
  const res = await send();
  expect(res.status).toBe(400);
  expect(JSON.stringify(await res.json())).toContain("Aaj ki limit khatam ho gay");
  expect(fetch).toHaveBeenLastCalledWith(`https://sg.storage.bunnycdn.com/sidoo-pictures/users/${USER}/1800000000000.jpg`, expect.objectContaining({ method: "DELETE" }));
});
it("only recognises photo links inside the person's own folder", () => {
  expect(ownPhotoPath(`https://sidoo-pictures.b-cdn.net/users/${USER}/17.jpg`, USER)).toBe(`users/${USER}/17.jpg`);
  expect(ownPhotoPath("https://sidoo-pictures.b-cdn.net/users/someone-else/17.jpg", USER)).toBeNull();
  expect(ownPhotoPath(`https://sidoo-pictures.b-cdn.net/users/${USER}/../other/17.jpg`, USER)).toBeNull();
  expect(ownPhotoPath("", USER)).toBeNull();
});
it("deleting a photo post removes its Bunny photo, then the post", async () => {
  const removed = vi.fn();
  const row = { id: "post", user_id: USER, bunny_video_id: null, storage_path: null, post_type: "photo", video_url: `https://sidoo-pictures.b-cdn.net/users/${USER}/17.jpg` };
  const db = { from: (table: string) => {
    const chain = { select: () => chain, eq: () => chain, maybeSingle: async () => ({ data: row, error: null }), delete: () => { removed(table); return chain; }, then: (resolve: (v: unknown) => unknown) => Promise.resolve({ error: null }).then(resolve) };
    return chain;
  } } as unknown as SupabaseClient<Database>;
  vi.mocked(fetch).mockResolvedValueOnce(new Response("Busy", { status: 500 }));
  expect(await removeOwnedVideo(db, USER, "post")).toMatchObject({ status: 502 });
  expect(removed).not.toHaveBeenCalled();
  expect(await removeOwnedVideo(db, USER, "post")).toEqual({ ok: true });
  expect(fetch).toHaveBeenLastCalledWith(`https://sg.storage.bunnycdn.com/sidoo-pictures/users/${USER}/17.jpg`, expect.objectContaining({ method: "DELETE" }));
  expect(removed).toHaveBeenCalledWith("videos");
});
it("resizes photos wider than 1920px and keeps smaller ones", () => {
  expect(photoTargetSize(4000, 3000)).toEqual({ width: 1920, height: 1440 });
  expect(photoTargetSize(1080, 1920)).toEqual({ width: 1080, height: 1920 });
  expect(photoTargetSize(0, 0)).toEqual({ width: 0, height: 0 });
});
it("stops at the daily limit before storing the photo", async () => {
  mocks.limit = 1; mocks.today = 1;
  const res = await send();
  expect(res.status).toBe(400);
  expect(await res.json()).toEqual({ error: "You have used today's photo post. You can post again tomorrow." });
  expect(fetch).not.toHaveBeenCalled();
  mocks.today = 0;
  expect((await send()).status).toBe(200);
});
