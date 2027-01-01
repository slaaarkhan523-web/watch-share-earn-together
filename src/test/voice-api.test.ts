// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { Route } from "@/routes/api/public/voice-message";
const USER = "123e4567-e89b-42d3-a456-426614174000", PEER = "123e4567-e89b-42d3-a456-426614174001", ID = "123e4567-e89b-42d3-a456-426614174002";
const m = vi.hoisted(() => ({ signedIn: true, existing: null as unknown, insert: vi.fn(), recipient: true, rpc: vi.fn(), cleanup: vi.fn(), row: null as unknown }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({
  auth: { getUser: async () => ({ data: { user: m.signedIn ? { id: "123e4567-e89b-42d3-a456-426614174000" } : null }, error: null }) },
  from: (table: string) => { let selected = ""; let inserted = false; const q = {
    select: (s: string) => { selected = s; return q; }, eq: () => q,
    maybeSingle: async () => ({ data: table === "profiles_public" ? (m.recipient ? { id: "peer" } : null) : selected === "sender_id" ? m.row : m.existing, error: null }),
    insert: (v: unknown) => { inserted = true; m.insert(v); return q; },
    single: async () => ({ data: inserted ? { id: "saved" } : null, error: null }),
  }; return q; }, rpc: m.rpc,
}) }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {} }));
vi.mock("@/lib/chat-media.server", () => ({ cleanupChatMedia: async () => ({ more: false }) }));
vi.mock("@/lib/voice-media.server", () => ({ cleanupVoiceMedia: m.cleanup, ownVoicePath: (url: string, owner: string) => url.startsWith(`https://sidoo-pictures.b-cdn.net/voice/${owner}/`) ? "audio-path" : null }));
const h = Route.options.server?.handlers;
if (!h || typeof h === "function" || typeof h.POST !== "function" || typeof h.DELETE !== "function" || typeof h.GET !== "function") throw new Error("Missing voice handlers");
const post = h.POST, del = h.DELETE, get = h.GET;
const bytes = new Uint8Array([0,0,0,20,102,116,121,112,77,52,65,32,0,0,0,0]);
const upload = async (headers: Record<string,string> = { authorization: "Bearer test", "content-type": "audio/mp4" }, body = bytes) => await post({ request: new Request(`https://example.test/api/public/voice-message?peer=${PEER}&id=${ID}&duration=15`, { method: "POST", headers, body: body.buffer as ArrayBuffer }) } as never) as Response;
const remove = async () => await del({ request: new Request("https://example.test/api/public/voice-message", { method: "DELETE", headers: { authorization: "Bearer test", "content-type": "application/json" }, body: JSON.stringify({ action: "everyone", id: ID }) }) } as never) as Response;
beforeEach(() => { vi.clearAllMocks(); m.signedIn=true; m.existing=null; m.row=null; m.recipient=true; m.rpc.mockResolvedValue({ data: true, error: null }); m.cleanup.mockResolvedValue({ more: false }); vi.stubEnv("BUNNY_STORAGE_PASSWORD", "test-password"); vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 201 }))); });
it("stores audio on Bunny using only the server password and inserts a voice message", async () => {
  const res = await upload(); expect(res.status).toBe(200);
  expect(fetch).toHaveBeenCalledWith(`https://sg.storage.bunnycdn.com/sidoo-pictures/voice/${USER}/${ID}.m4a`, expect.objectContaining({ method: "PUT", headers: expect.objectContaining({ AccessKey: "test-password" }) }));
  expect(m.insert).toHaveBeenCalledWith(expect.objectContaining({ sender_id: USER, recipient_id: PEER, message_type: "voice", voice_duration: 15, voice_url: `https://sidoo-pictures.b-cdn.net/voice/${USER}/${ID}.m4a` }));
  expect(JSON.stringify(await res.json())).not.toContain("test-password");
});
it("rejects missing/invalid authentication and does not upload", async () => {
  expect((await upload({})).status).toBe(401); m.signedIn=false; expect((await upload()).status).toBe(401); expect(fetch).not.toHaveBeenCalled();
});
it("retry after a lost reply returns the same message without creating another upload", async () => {
  m.existing={ id: "saved", recipient_id: PEER }; expect((await upload()).status).toBe(200); expect(fetch).not.toHaveBeenCalled(); expect(m.insert).not.toHaveBeenCalled();
});
it("blocks unavailable recipients before storage and rejects fake audio", async () => {
  m.recipient=false; expect((await upload()).status).toBe(403); m.recipient=true;
  expect((await upload({ authorization: "Bearer test", "content-type": "audio/mp4" }, new Uint8Array([1,2,3]))).status).toBe(400); expect(fetch).not.toHaveBeenCalled();
});
it("Bunny errors retain the recording with status and reply", async () => {
  vi.mocked(fetch).mockResolvedValueOnce(new Response("Unauthorized", { status: 401 }));
  const res=await upload(); expect(res.status).toBe(502); expect(await res.json()).toMatchObject({ error: expect.stringContaining("HTTP 401): Unauthorized") }); expect(m.insert).not.toHaveBeenCalled();
});
it("only sender can delete for everyone and cleanup failure is retryable", async () => {
  m.row={ sender_id: PEER }; expect((await remove()).status).toBe(403); expect(m.rpc).not.toHaveBeenCalled();
  m.row={ sender_id: USER }; m.cleanup.mockResolvedValueOnce({ error: "Bunny HTTP 503" }); expect((await remove()).status).toBe(502); expect((await remove()).status).toBe(200);
});

it("waveform reads are authenticated, participant-scoped and streamed from Bunny", async () => {
  const read = async (headers: Record<string,string> = { authorization: "Bearer test" }) => await get({ request: new Request(`https://example.test/api/public/voice-message?id=${ID}`, { headers }) } as never) as Response;
  expect((await read({})).status).toBe(401);
  m.existing = { voice_url: `https://sidoo-pictures.b-cdn.net/voice/${USER}/${ID}.m4a`, sender_id: USER, recipient_id: PEER, deleted_for_everyone_at: null };
  vi.mocked(fetch).mockResolvedValueOnce(new Response(bytes, { status: 200, headers: { "content-type": "audio/mp4" } }));
  const response = await read();expect(response.status).toBe(200);expect((await response.arrayBuffer()).byteLength).toBe(bytes.byteLength);
  m.existing = { voice_url: "https://evil.test/audio", sender_id: USER, recipient_id: PEER, deleted_for_everyone_at: null };expect((await read()).status).toBe(404);
  m.existing = { voice_url: `https://sidoo-pictures.b-cdn.net/voice/${PEER}/${ID}.m4a`, sender_id: PEER, recipient_id: ID, deleted_for_everyone_at: null };expect((await read()).status).toBe(404);
});
