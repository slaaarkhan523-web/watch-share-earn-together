ALTER TABLE public.videos ADD COLUMN post_type text NOT NULL DEFAULT 'video';
ALTER TABLE public.videos ADD CONSTRAINT videos_post_type_check CHECK (post_type IN ('video','text','photo'));
ALTER TABLE public.videos ADD CONSTRAINT videos_social_content_check CHECK (post_type = 'video' OR (post_type = 'text' AND length(btrim(title)) BETWEEN 1 AND 2000 AND video_url = '' AND storage_path IS NULL AND bunny_video_id IS NULL) OR (post_type = 'photo' AND video_url = '' AND bunny_video_id IS NULL AND storage_path LIKE user_id::text || '/%' AND storage_path ~* '\.(jpg|jpeg|png|webp)$'));
CREATE OR REPLACE VIEW public.discovery_videos AS
 SELECT v.id,v.user_id,v.title,v.description,v.hashtags,v.category,v.music_name,v.video_url,v.storage_path,v.views_count,v.likes_count,v.comments_count,v.shares_count,v.saves_count,v.created_at,
 (SELECT max(b.expires_at) FROM public.boosts b WHERE b.video_id=v.id AND b.kind='post' AND b.cancelled_at IS NULL AND b.expires_at>now()) AS boost_expires_at,
 (SELECT max(b.expires_at) FROM public.boosts b WHERE b.video_id=v.id AND b.kind='post' AND b.cancelled_at IS NULL AND b.expires_at>now()) AS featured_until,
 v.post_type
 FROM public.videos v JOIN public.profiles p ON p.id=v.user_id WHERE v.is_removed=false AND v.moderation_status='approved' AND p.is_banned=false AND NOT public.is_blocked_by(v.user_id);