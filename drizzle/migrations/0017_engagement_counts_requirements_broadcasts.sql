
CREATE TABLE public.earning_requirements (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  min_followers integer NOT NULL DEFAULT 500 CHECK (min_followers >= 0),
  min_likes integer NOT NULL DEFAULT 2000 CHECK (min_likes >= 0),
  min_views integer NOT NULL DEFAULT 10000 CHECK (min_views >= 0),
  min_referrals integer NOT NULL DEFAULT 5 CHECK (min_referrals >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.earning_requirements(id) VALUES (1);
ALTER TABLE public.earning_requirements ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.earning_requirements TO anon, authenticated;
GRANT UPDATE ON public.earning_requirements TO authenticated;
CREATE POLICY "Requirements readable by everyone" ON public.earning_requirements FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admin updates requirements" ON public.earning_requirements FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()),'admin'))) WITH CHECK ((select public.has_role((select auth.uid()),'admin')));

CREATE TABLE public.broadcast_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text NOT NULL,
  sent_by uuid NOT NULL,
  recipients integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.broadcast_notifications ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.broadcast_notifications TO authenticated;
CREATE POLICY "Admin reads broadcast history" ON public.broadcast_notifications FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
CREATE INDEX notifications_user_created_idx ON public.notifications(user_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.admin_broadcast_notification(p_title text, p_body text) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_admin uuid := auth.uid(); v_count integer;
BEGIN
  IF v_admin IS NULL OR NOT public.has_role(v_admin,'admin') THEN RAISE EXCEPTION 'Admin access required'; END IF;
  IF length(trim(coalesce(p_title,''))) = 0 OR length(trim(coalesce(p_body,''))) = 0 THEN RAISE EXCEPTION 'Title and message are required'; END IF;
  IF length(p_title) > 120 OR length(p_body) > 1000 THEN RAISE EXCEPTION 'Notification is too long'; END IF;
  INSERT INTO public.notifications(user_id,type,title,body)
    SELECT id,'broadcast',trim(p_title),trim(p_body) FROM public.profiles WHERE NOT is_banned;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  INSERT INTO public.broadcast_notifications(title,body,sent_by,recipients) VALUES(trim(p_title),trim(p_body),v_admin,v_count);
  RETURN v_count;
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_broadcast_notification(text,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_broadcast_notification(text,text) TO authenticated;

ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;

-- Engagement counters
CREATE OR REPLACE FUNCTION public.sync_like_counts() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_video uuid := coalesce(NEW.video_id, OLD.video_id); v_owner uuid;
BEGIN
  UPDATE public.videos SET likes_count = (SELECT count(*) FROM public.video_likes WHERE video_id = v_video) WHERE id = v_video RETURNING user_id INTO v_owner;
  IF v_owner IS NOT NULL THEN
    UPDATE public.profiles SET total_likes = (SELECT coalesce(sum(likes_count),0) FROM public.videos WHERE user_id = v_owner AND NOT is_removed) WHERE id = v_owner;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER video_likes_counts AFTER INSERT OR DELETE ON public.video_likes FOR EACH ROW EXECUTE FUNCTION public.sync_like_counts();

CREATE OR REPLACE FUNCTION public.sync_comment_counts() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_video uuid := coalesce(NEW.video_id, OLD.video_id);
BEGIN
  UPDATE public.videos SET comments_count = (SELECT count(*) FROM public.video_comments WHERE video_id = v_video) WHERE id = v_video;
  RETURN NULL;
END $$;
CREATE TRIGGER video_comments_counts AFTER INSERT OR DELETE ON public.video_comments FOR EACH ROW EXECUTE FUNCTION public.sync_comment_counts();

CREATE OR REPLACE FUNCTION public.sync_save_counts() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_video uuid := coalesce(NEW.video_id, OLD.video_id);
BEGIN
  UPDATE public.videos SET saves_count = (SELECT count(*) FROM public.video_saves WHERE video_id = v_video) WHERE id = v_video;
  RETURN NULL;
END $$;
CREATE TRIGGER video_saves_counts AFTER INSERT OR DELETE ON public.video_saves FOR EACH ROW EXECUTE FUNCTION public.sync_save_counts();

CREATE OR REPLACE FUNCTION public.sync_follow_counts() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_follower uuid := coalesce(NEW.follower_id, OLD.follower_id); v_following uuid := coalesce(NEW.following_id, OLD.following_id);
BEGIN
  UPDATE public.profiles SET followers_count = (SELECT count(*) FROM public.follows WHERE following_id = v_following) WHERE id = v_following;
  UPDATE public.profiles SET following_count = (SELECT count(*) FROM public.follows WHERE follower_id = v_follower) WHERE id = v_follower;
  RETURN NULL;
END $$;
CREATE TRIGGER follows_counts AFTER INSERT OR DELETE ON public.follows FOR EACH ROW EXECUTE FUNCTION public.sync_follow_counts();

CREATE OR REPLACE FUNCTION public.record_video_share(p_video_id uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_count integer;
BEGIN
  UPDATE public.videos SET shares_count = shares_count + 1 WHERE id = p_video_id AND NOT is_removed RETURNING shares_count INTO v_count;
  RETURN coalesce(v_count, 0);
END $$;
REVOKE EXECUTE ON FUNCTION public.record_video_share(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.record_video_share(uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.record_video_view(p_video_id uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_user uuid := auth.uid(); v_owner uuid; v_count integer;
BEGIN
  IF v_user IS NULL THEN RETURN 0; END IF;
  SELECT user_id INTO v_owner FROM public.videos WHERE id = p_video_id AND NOT is_removed;
  IF v_owner IS NULL OR v_owner = v_user THEN RETURN 0; END IF;
  UPDATE public.videos SET views_count = views_count + 1 WHERE id = p_video_id RETURNING views_count INTO v_count;
  UPDATE public.profiles SET total_views = total_views + 1 WHERE id = v_owner;
  RETURN v_count;
END $$;
REVOKE EXECUTE ON FUNCTION public.record_video_view(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.record_video_view(uuid) TO authenticated;

-- Backfill counts
UPDATE public.videos v SET
  likes_count = (SELECT count(*) FROM public.video_likes l WHERE l.video_id = v.id),
  comments_count = (SELECT count(*) FROM public.video_comments c WHERE c.video_id = v.id),
  saves_count = (SELECT count(*) FROM public.video_saves s WHERE s.video_id = v.id);
UPDATE public.profiles p SET
  followers_count = (SELECT count(*) FROM public.follows f WHERE f.following_id = p.id),
  following_count = (SELECT count(*) FROM public.follows f WHERE f.follower_id = p.id),
  total_likes = (SELECT coalesce(sum(likes_count),0) FROM public.videos v WHERE v.user_id = p.id AND NOT v.is_removed),
  total_views = (SELECT coalesce(sum(views_count),0) FROM public.videos v WHERE v.user_id = p.id AND NOT v.is_removed);

-- Referral activation when a name is added after watching
CREATE OR REPLACE FUNCTION public.activate_referral_on_name() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_ref uuid;
BEGIN
  SELECT id INTO v_ref FROM public.referrals WHERE referred_user_id = NEW.id AND activated_at IS NULL;
  IF v_ref IS NOT NULL THEN PERFORM public.activate_referral_if_eligible(v_ref); END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER profiles_referral_name AFTER UPDATE OF display_name ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.activate_referral_on_name();

-- Requirement-aware unlock check
CREATE OR REPLACE FUNCTION public.earning_unlocked(p_user_id uuid) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_followers integer; v_views bigint; v_likes bigint; v_referrals integer; r public.earning_requirements%rowtype;
BEGIN
  SELECT * INTO r FROM public.earning_requirements WHERE id = 1;
  SELECT count(*) INTO v_followers FROM public.follows WHERE following_id=p_user_id;
  SELECT coalesce(sum(views_count),0), coalesce(sum(likes_count),0) INTO v_views,v_likes FROM public.videos WHERE user_id=p_user_id AND is_removed=false;
  SELECT count(*) INTO v_referrals FROM public.referrals WHERE inviter_id=p_user_id AND activated_at IS NOT NULL AND last_active_at > now()-interval '15 days';
  RETURN v_followers>=coalesce(r.min_followers,500) AND v_likes>=coalesce(r.min_likes,2000) AND v_views>=coalesce(r.min_views,10000) AND v_referrals>=coalesce(r.min_referrals,5);
END $$;
