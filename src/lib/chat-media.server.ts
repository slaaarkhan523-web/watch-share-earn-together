import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { ownChatMediaPath } from './chat-media-rules';
import { deleteBunnyPhoto } from './bunny-storage.server';
export async function cleanupChatMedia(db: SupabaseClient<Database>, userId: string, id: string, chat: boolean): Promise<{ error?: string; more?: boolean }> {
  let query = db.from('chat_media_cleanup').select('id,sender_id,media_url').or(`sender_id.eq.${userId},recipient_id.eq.${userId}`).order('created_at').limit(10);
  if (!chat) query = query.eq('id',id);
  const { data, error } = await query;
  if (error) return { error: 'Attachment cleanup could not load. Please retry.' };
  for (const row of data ?? []) {
    const path = ownChatMediaPath(row.media_url,row.sender_id);
    if (!path) return { error: 'Invalid attachment address. Please retry.' };
    const result = await deleteBunnyPhoto(path);
    if (!result.ok) return { error: `Attachment deletion failed (HTTP ${result.status}): ${result.body || 'No connection'}. Please retry.` };
    const name=path.split('/').pop()?.replace(/\.(jpg|mp4|mov|webm)$/,'');
    if(name){const thumbnail=await deleteBunnyPhoto(`thumbnails/${row.sender_id}/${name}.jpg`);if(!thumbnail.ok)return {error:`Thumbnail deletion failed (HTTP ${thumbnail.status}). Please retry.`};}
    const removed = await db.from('chat_media_cleanup').delete().eq('id',row.id);
    if (removed.error) return { error: 'Attachment cleanup could not save. Please retry.' };
  }
  return { more: chat && (data?.length ?? 0) === 10 };
}
