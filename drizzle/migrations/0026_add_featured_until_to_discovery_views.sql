CREATE OR REPLACE VIEW public.discovery_videos AS
 SELECT v.id, v.user_id, v.title, v.description, v.hashtags, v.category, v.music_name, v.video_url, v.storage_path,
    v.views_count, v.likes_count, v.comments_count, v.shares_count, v.saves_count, v.created_at,
    ( SELECT max(b.expires_at) AS max FROM boosts b
       WHERE b.video_id = v.id AND b.kind = 'post'::text AND b.cancelled_at IS NULL AND b.expires_at > now()) AS boost_expires_at,
    ( SELECT max(b.expires_at) AS max FROM boosts b
       WHERE b.video_id = v.id AND b.kind = 'post'::text AND b.cancelled_at IS NULL AND b.expires_at > now()) AS featured_until
   FROM videos v JOIN profiles p ON p.id = v.user_id
  WHERE v.is_removed = false AND v.moderation_status = 'approved'::text AND p.is_banned = false;

CREATE OR REPLACE VIEW public.profiles_public AS
 SELECT id, username, display_name, avatar_url, bio, followers_count, following_count, total_views, total_likes,
    is_creator_unlocked, is_verified, total_earned_coins, created_at,
    ( SELECT max(b.expires_at) AS max FROM boosts b
       WHERE b.user_id = profiles.id AND b.kind = 'profile'::text AND b.cancelled_at IS NULL AND b.expires_at > now()) AS boost_expires_at,
    ( SELECT max(b.expires_at) AS max FROM boosts b
       WHERE b.user_id = profiles.id AND b.kind = 'profile'::text AND b.cancelled_at IS NULL AND b.expires_at > now()) AS featured_until
   FROM profiles
  WHERE is_banned = false;