// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { Route } from "@/routes/api/public/video-upload";
const mocks = vi.hoisted(() => ({ insert: vi.fn(), get: vi.fn(), create: vi.fn(), remove: vi.fn(), owner: "owner", existing: false }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ rpc: async () => ({ data: [{ post_type: "video", remaining: 1 }], error: null }), auth: { getUser: async () => ({ data: { user: { id: "owner" } }, error: null }) }, from: (name: string) => {
  const chain = { select: () => chain, eq: () => chain, maybeSingle: async () => ({ data: name === "videos" ? mocks.existing ? { id: "existing" } : null : { daily_upload_limit: 0 } }), insert: mocks.insert };
  return chain;
} }) }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: () => {
  const chain = { select: () => chain, eq: () => chain, maybeSingle: async () => ({ data: { user_id: mocks.owner, bunny_video_id: "123e4567-e89b-42d3-a456-426614174000" } }) };
  return chain;
} } }));
vi.mock("@/lib/bunny.server", () => ({ bunnyConfig: () => ({ libraryId: "123", apiKey: "test", cdnHost: "test.b-cdn.net" }), tusSignature: async () => "a".repeat(64), playbackUrl: (host: string, id: string) => `https://${host}/${id}/playlist.m3u8`, getBunnyVideo: mocks.get, createBunnyVideo: mocks.create, deleteBunnyVideo: mocks.remove }));
const handlers = Route.options.server?.handlers;
if (!handlers || typeof handlers === "function" || typeof handlers.POST !== "function") throw new Error("Expected upload POST handler");
const post = handlers.POST;
const body = { action: "publish", videoId: "123e4567-e89b-42d3-a456-426614174000", expiration: 2000000000, signature: "a".repeat(64), title: "New clip", description: "", hashtags: [], category: "Entertainment" };
async function call(input = body) { return await post({ request: new Request("https://example.com/api/public/video-upload", { method: "POST", headers: { authorization: "Bearer test" }, body: JSON.stringify(input) }) } as never) as Response; }
beforeEach(() => { vi.clearAllMocks(); mocks.owner = "owner"; mocks.existing = false; mocks.insert.mockResolvedValue({ error: null }); mocks.get.mockResolvedValue({ status: 4, length: 20 }); });
it("does not publish while Bunny is still processing", async () => {
  mocks.get.mockResolvedValue({ status: 3, length: 20 });
  const res = await call();
  expect(res.status).toBe(202);
  expect(await res.json()).toEqual({ ready: false });
  expect(mocks.insert).not.toHaveBeenCalled();
});
it("publishes only Ready video with the HLS address", async () => {
  expect((await call()).status).toBe(200);
  expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ user_id: "owner", bunny_video_id: body.videoId, video_url: `https://test.b-cdn.net/${body.videoId}/playlist.m3u8` }));
});
it("does not publish or delete a file which failed processing", async () => {
  mocks.get.mockResolvedValue({ status: 5, length: 20 });
  expect((await call()).status).toBe(422);
  expect(mocks.insert).not.toHaveBeenCalled();
  expect(mocks.remove).not.toHaveBeenCalled();
});
it("rejects another person's upload even with a copied signature", async () => {
  mocks.owner = "someone-else";
  expect((await call()).status).toBe(403);
  expect(mocks.get).not.toHaveBeenCalled();
  expect(mocks.insert).not.toHaveBeenCalled();
});
it("does not duplicate a post when publish is retried", async () => {
  mocks.existing = true;
  expect((await call()).status).toBe(200);
  expect(mocks.insert).not.toHaveBeenCalled();
});
it("reuses the same Bunny video when the create request is retried", async () => {
  const res = await call({ action: "create", requestId: body.videoId, title: body.title, bytes: 1024, seconds: 20 } as unknown as typeof body);
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ videoId: body.videoId, libraryId: "123", expiration: expect.any(Number), signature: body.signature });
  expect(mocks.create).not.toHaveBeenCalled();
});
it("saves the owned Bunny Storage thumbnail link with the new post",async()=>{const thumbnailUrl=`https://sidoo-pictures.b-cdn.net/thumbnails/owner/${body.videoId}.jpg`;expect((await call({...body,thumbnailUrl} as typeof body)).status).toBe(200);expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({thumbnail_url:thumbnailUrl}));});
it("rejects a thumbnail reference belonging to another account",async()=>{expect((await call({...body,thumbnailUrl:`https://sidoo-pictures.b-cdn.net/thumbnails/other/${body.videoId}.jpg`} as typeof body)).status).toBe(403);expect(mocks.insert).not.toHaveBeenCalled();});
