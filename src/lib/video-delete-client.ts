import { supabase } from '@/integrations/supabase/client';
const ORIGIN = import.meta.env.DEV ? '' : 'https://sidoo.app';
export async function deleteMyVideo(id: string): Promise<void> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error('Sign in to delete a video.');
  let response: Response;
  try { response = await fetch(`${ORIGIN}/api/public/video-delete`, { method: 'POST', headers: { Authorization: `Bearer ${data.session.access_token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) }); }
  catch { throw new Error('No connection. Please retry.'); }
  const result = await response.json().catch(() => null) as { error?: string } | null;
  if (!response.ok) throw new Error(result?.error || `Video could not be deleted (HTTP ${response.status}).`);
}
