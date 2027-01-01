import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { bunnyConfig } from '@/lib/bunny.server';
import { deleteBunnyPhoto, ownPhotoPath } from '@/lib/bunny-storage.server';

/** Caller identity is verified by the route before this operation. */
export async function removeOwnedVideo(db: SupabaseClient<Database>, userId: string, id: string): Promise<{ ok: true } | { error: string; status: number }> {
  const { data: video, error } = await db.from('videos').select('id,user_id,bunny_video_id,storage_path,post_type,video_url,thumbnail_url').eq('id', id).maybeSingle();
  if (error) return { error: error.message, status: 503 };
  if (!video) return { ok: true }; // A lost success reply can safely be retried.
  if (video.user_id !== userId) return { error: 'You can only delete your own video.', status: 403 };
  if (video.bunny_video_id) {
    const cfg = bunnyConfig();
    if (!cfg) return { error: 'Video deletion is unavailable. Please retry later.', status: 503 };
    try {
      const response = await fetch(`https://video.bunnycdn.com/library/${cfg.libraryId}/videos/${video.bunny_video_id}`, { method: 'DELETE', headers: { AccessKey: cfg.apiKey } });
      if (!response.ok && response.status !== 404) {
        const detail = await response.text();
        console.error('Bunny video delete failed', response.status, detail);
        return { error: `Bunny could not delete the video (HTTP ${response.status}). Please retry.`, status: 502 };
      }
    } catch { return { error: 'No connection to Bunny. Please retry.', status: 503 }; }
  }
  if(video.bunny_video_id&&video.thumbnail_url===`https://sidoo-pictures.b-cdn.net/thumbnails/${userId}/${video.bunny_video_id}.jpg`){const thumbnail=await deleteBunnyPhoto(`thumbnails/${userId}/${video.bunny_video_id}.jpg`);if(!thumbnail.ok)return {error:`Thumbnail deletion failed (HTTP ${thumbnail.status}). Please retry.`,status:502};}
  const photoPath = video.post_type === 'photo' ? ownPhotoPath(video.video_url ?? '', userId) : null;
  if (photoPath) {
    const removed = await deleteBunnyPhoto(photoPath);
    if (!removed.ok) return { error: removed.status ? `Bunny could not delete the photo (HTTP ${removed.status}). Please retry.` : 'No connection to Bunny. Please retry.', status: removed.status ? 502 : 503 };
  }
  if (video.storage_path) {
    const { error: fileError } = await db.storage.from('videos').remove([video.storage_path]);
    if (fileError) return { error: fileError.message, status: 503 };
  }
  // Foreign keys atomically remove comments, likes, saves and reports with the video.
  const { error: deleteError } = await db.from('videos').delete().eq('id', id).eq('user_id', userId);
  if (deleteError) return { error: deleteError.message, status: 503 };
  if (video.bunny_video_id) await db.from('video_upload_tickets').delete().eq('bunny_video_id', video.bunny_video_id).eq('user_id', userId);
  return { ok: true };
}
