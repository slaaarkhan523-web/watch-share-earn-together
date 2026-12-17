CREATE OR REPLACE FUNCTION public.is_blocked_by(p_owner uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_blocks b WHERE b.blocker_id = p_owner AND b.blocked_id = (SELECT auth.uid()));
$$;
REVOKE ALL ON FUNCTION public.is_blocked_by(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_blocked_by(uuid) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.is_blocked_from_video(p_video uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.videos v JOIN public.user_blocks b ON b.blocker_id = v.user_id
     WHERE v.id = p_video AND b.blocked_id = (SELECT auth.uid()));
$$;
REVOKE ALL ON FUNCTION public.is_blocked_from_video(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_blocked_from_video(uuid) TO anon, authenticated, service_role;

ALTER POLICY message_send ON public.messages
  WITH CHECK ((sender_id = (SELECT auth.uid())) AND (delivered_at IS NULL) AND (read_at IS NULL) AND (NOT hidden_by_sender) AND (NOT hidden_by_recipient) AND (deleted_for_everyone_at IS NULL) AND ((image_path IS NULL) OR (image_path LIKE (((SELECT auth.uid()))::text || '/%'))) AND (NOT public.is_blocked_by(recipient_id)));

ALTER POLICY "Users can post comments" ON public.video_comments
  WITH CHECK ((user_id = (SELECT auth.uid())) AND (NOT public.is_blocked_from_video(video_id)));

ALTER POLICY "Users can follow others" ON public.follows
  WITH CHECK ((follower_id = (SELECT auth.uid())) AND (NOT public.is_blocked_by(following_id)));

ALTER POLICY videos_signed_read ON public.videos
  USING (((is_removed = false) AND (NOT public.is_blocked_by(user_id))) OR (user_id = (SELECT auth.uid())) OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

CREATE OR REPLACE FUNCTION public.remove_follow_on_block()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  DELETE FROM public.follows WHERE follower_id = NEW.blocked_id AND following_id = NEW.blocker_id;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.remove_follow_on_block() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER user_blocks_remove_follow AFTER INSERT ON public.user_blocks
  FOR EACH ROW EXECUTE FUNCTION public.remove_follow_on_block();

CREATE OR REPLACE VIEW public.profiles_public AS
 SELECT id, username, display_name, avatar_url, bio, followers_count, following_count, total_views, total_likes,
    is_creator_unlocked, is_verified, total_earned_coins, created_at,
    ( SELECT max(b.expires_at) FROM public.boosts b
       WHERE b.user_id = profiles.id AND b.kind = 'profile' AND b.cancelled_at IS NULL AND b.expires_at > now()) AS boost_expires_at,
    ( SELECT max(b.expires_at) FROM public.boosts b
       WHERE b.user_id = profiles.id AND b.kind = 'profile' AND b.cancelled_at IS NULL AND b.expires_at > now()) AS featured_until
   FROM public.profiles
  WHERE is_banned = false AND NOT public.is_blocked_by(id);

CREATE OR REPLACE VIEW public.discovery_videos AS
 SELECT v.id, v.user_id, v.title, v.description, v.hashtags, v.category, v.music_name, v.video_url, v.storage_path,
    v.views_count, v.likes_count, v.comments_count, v.shares_count, v.saves_count, v.created_at,
    ( SELECT max(b.expires_at) FROM public.boosts b
       WHERE b.video_id = v.id AND b.kind = 'post' AND b.cancelled_at IS NULL AND b.expires_at > now()) AS boost_expires_at,
    ( SELECT max(b.expires_at) FROM public.boosts b
       WHERE b.video_id = v.id AND b.kind = 'post' AND b.cancelled_at IS NULL AND b.expires_at > now()) AS featured_until
   FROM public.videos v JOIN public.profiles p ON p.id = v.user_id
  WHERE v.is_removed = false AND v.moderation_status = 'approved' AND p.is_banned = false AND NOT public.is_blocked_by(v.user_id);