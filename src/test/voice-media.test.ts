// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { ownVoicePath, cleanupVoiceMedia } from "@/lib/voice-media.server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
const id = "123e4567-e89b-42d3-a456-426614174000";
const deleted = vi.fn(); const scope = vi.fn();
const db = (rows: unknown[]) => ({ from: () => {
  const q = { select: () => q, or: (s: string) => { scope(s); return q; }, order: () => q, limit: () => q, eq: () => q, delete: () => { deleted(); return q; }, then: (done: (v: unknown) => unknown) => Promise.resolve({ data: rows, error: null }).then(done) }; return q;
} }) as unknown as SupabaseClient<Database>;
beforeEach(() => { vi.clearAllMocks(); vi.stubEnv("BUNNY_STORAGE_PASSWORD", "test"); vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 200 }))); });
it("recognizes only owner-scoped Bunny audio links", () => {
  expect(ownVoicePath(`https://sidoo-pictures.b-cdn.net/voice/owner/${id}.m4a`, "owner")).toBe(`voice/owner/${id}.m4a`);
  expect(ownVoicePath(`https://evil.test/voice/owner/${id}.m4a`, "owner")).toBeNull();
  expect(ownVoicePath(`https://sidoo-pictures.b-cdn.net/voice/other/${id}.m4a`, "owner")).toBeNull();
});
it("no queued deletion preserves the other person's recording", async () => {
  expect(await cleanupVoiceMedia(db([]), "owner", id, false)).toEqual({ more: false }); expect(fetch).not.toHaveBeenCalled();
});
it("Bunny failure retains cleanup for retry and 404 succeeds", async () => {
  const rows = [{ id, sender_id: "owner", audio_url: `https://sidoo-pictures.b-cdn.net/voice/owner/${id}.m4a` }];
  vi.mocked(fetch).mockResolvedValueOnce(new Response("Busy", { status: 503 }));
  expect(await cleanupVoiceMedia(db(rows), "owner", id, false)).toMatchObject({ error: expect.stringContaining("503") }); expect(deleted).not.toHaveBeenCalled();
  vi.mocked(fetch).mockResolvedValueOnce(new Response("", { status: 404 }));
  expect(await cleanupVoiceMedia(db(rows), "owner", id, false)).toEqual({ more: false }); expect(deleted).toHaveBeenCalledTimes(1); expect(scope).toHaveBeenCalledWith("sender_id.eq.owner,recipient_id.eq.owner");
});
