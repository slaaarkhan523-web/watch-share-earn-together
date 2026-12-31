import { createFileRoute } from '@tanstack/react-router';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import type { Database } from '@/integrations/supabase/types';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'authorization, content-type', 'Cache-Control': 'no-store' };
const json = (body: unknown, status: number) => Response.json(body, { status, headers: CORS });
export const Route = createFileRoute('/api/public/video-delete')({
  server: { handlers: {
    OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
    POST: async ({ request }) => {
      const token = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
      if (!token) return json({ error: 'Sign in to delete a video.' }, 401);
      const db = createClient<Database>(process.env['SUPABASE_URL'] ?? '', process.env['SUPABASE_PUBLISHABLE_KEY'] ?? '', { auth: { persistSession: false, autoRefreshToken: false } });
      const { data, error } = await db.auth.getUser(token);
      if (error || !data.user) return json({ error: 'Sign in to delete a video.' }, 401);
      const parsed = z.object({ id: z.string().uuid() }).safeParse(await request.json().catch(() => null));
      if (!parsed.success) return json({ error: 'Invalid video.' }, 400);
      const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
      const { removeOwnedVideo } = await import('@/lib/video-delete.server');
      const result = await removeOwnedVideo(supabaseAdmin, data.user.id, parsed.data.id);
      return json(result, 'error' in result ? result.status : 200);
    },
  } },
});
