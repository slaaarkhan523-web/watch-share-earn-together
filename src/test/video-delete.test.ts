// @vitest-environment node
import { beforeEach, expect, it, vi } from 'vitest';
import { removeOwnedVideo } from '@/lib/video-delete.server';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
const mocks = vi.hoisted(() => ({ owner: 'me', row: true, file: true, remove: vi.fn(), storage: vi.fn(), eq: vi.fn(), dbError: null as { message: string } | null }));
vi.mock('@/lib/bunny.server', () => ({ bunnyConfig: () => ({ libraryId: 'library', apiKey: 'test-only-key' }) }));
const db = { from: (table: string) => {
  const chain = { select: () => chain, eq: (key: string, value: string) => { mocks.eq(key, value); return chain; }, maybeSingle: async () => ({ data: mocks.row ? { id: 'video', user_id: mocks.owner, bunny_video_id: mocks.file ? 'bunny-video' : null, storage_path: null } : null, error: null }), delete: () => { mocks.remove(table); return chain; }, then: (resolve: (v: unknown) => unknown) => Promise.resolve({ error: mocks.dbError }).then(resolve) };
  return chain;
}, storage: { from: () => ({ remove: mocks.storage }) } } as unknown as SupabaseClient<Database>;
beforeEach(() => { vi.clearAllMocks(); mocks.owner = 'me'; mocks.row = true; mocks.file = true; mocks.dbError = null; vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 200 }))); });
it('rejects deleting another person’s video before touching Bunny or rows', async () => {
  mocks.owner = 'other'; expect(await removeOwnedVideo(db, 'me', 'video')).toEqual({ error: 'You can only delete your own video.', status: 403 }); expect(fetch).not.toHaveBeenCalled(); expect(mocks.remove).not.toHaveBeenCalled();
});
it('deletes Bunny first then only the authenticated owner’s video row', async () => {
  expect(await removeOwnedVideo(db, 'me', 'video')).toEqual({ ok: true }); expect(fetch).toHaveBeenCalledWith('https://video.bunnycdn.com/library/library/videos/bunny-video', expect.objectContaining({ method: 'DELETE' })); expect(mocks.remove).toHaveBeenCalledWith('videos'); expect(mocks.eq).toHaveBeenCalledWith('user_id', 'me');
});
it('keeps the database video on a Bunny failure and allows retry', async () => {
  vi.mocked(fetch).mockResolvedValueOnce(new Response('Busy', { status: 503 })); expect(await removeOwnedVideo(db, 'me', 'video')).toMatchObject({ status: 502 }); expect(mocks.remove).not.toHaveBeenCalled(); expect(await removeOwnedVideo(db, 'me', 'video')).toEqual({ ok: true });
});
it('can retry after Bunny already deleted the file but the row deletion failed', async () => {
  mocks.dbError = { message: 'Temporary database error' }; expect(await removeOwnedVideo(db, 'me', 'video')).toMatchObject({ status: 503 }); mocks.dbError = null; vi.mocked(fetch).mockResolvedValueOnce(new Response('', { status: 404 })); expect(await removeOwnedVideo(db, 'me', 'video')).toEqual({ ok: true });
});
it('is idempotent after a successful delete reply was lost', async () => {
  mocks.row = false; expect(await removeOwnedVideo(db, 'me', 'video')).toEqual({ ok: true }); expect(fetch).not.toHaveBeenCalled(); expect(mocks.remove).not.toHaveBeenCalled();
});
it('supports older stored videos without calling Bunny', async () => {
  mocks.file = false; expect(await removeOwnedVideo(db, 'me', 'video')).toEqual({ ok: true }); expect(fetch).not.toHaveBeenCalled(); expect(mocks.remove).toHaveBeenCalledWith('videos');
});
