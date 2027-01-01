// @vitest-environment node
import { expect, it, vi } from 'vitest';
import { Route } from '@/routes/api/public/video-delete';
const mocks = vi.hoisted(() => ({ remove: vi.fn(), valid: true }));
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth: { getUser: async () => ({ data: { user: mocks.valid ? { id: 'verified-user' } : null }, error: null }) } }) }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: {} }));
vi.mock('@/lib/video-delete.server', () => ({ removeOwnedVideo: mocks.remove }));
const handlers = Route.options.server?.handlers;
if (!handlers || typeof handlers === 'function' || typeof handlers.POST !== 'function') throw new Error('Expected delete handler');
const post = handlers.POST;
const id = '123e4567-e89b-42d3-a456-426614174000';
async function call(token: string, body: unknown = { id }) { return await post({ request: new Request('https://sidoo.app/api/public/video-delete', { method: 'POST', ...(token ? { headers: { authorization: `Bearer ${token}` } } : {}), body: JSON.stringify(body) }) } as never) as Response; }
it('rejects signed-out requests', async () => { expect((await call('')).status).toBe(401); expect(mocks.remove).not.toHaveBeenCalled(); });
it('derives ownership from verified identity, not a forged body user id', async () => { mocks.remove.mockResolvedValue({ ok: true }); expect((await call('test', { id, userId: 'victim' })).status).toBe(200); expect(mocks.remove).toHaveBeenCalledWith({}, 'verified-user', id); });
it('rejects invalid ids', async () => { expect((await call('test', { id: '../other' })).status).toBe(400); });
