CREATE OR REPLACE FUNCTION public.browse_social_videos(p_following boolean DEFAULT false, p_owner uuid DEFAULT null, p_query text DEFAULT '', p_offset integer DEFAULT 0, p_limit integer DEFAULT 20)
RETURNS TABLE(id uuid,user_id uuid,title text,description text,hashtags text[],category text,music_name text,video_url text,storage_path text,views_count integer,likes_count integer,comments_count integer,shares_count integer,saves_count integer,created_at timestamptz,featured_until timestamptz,post_type text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
 SELECT v.id,v.user_id,v.title,v.description,v.hashtags,v.category,v.music_name,v.video_url,v.storage_path,v.views_count,v.likes_count,v.comments_count,v.shares_count,v.saves_count,v.created_at,v.featured_until,v.post_type
 FROM public.discovery_videos v
 WHERE (NOT p_following OR (v.post_type='video' AND v.user_id IN (SELECT f.following_id FROM public.follows f WHERE f.follower_id=(select auth.uid()))))
 AND (p_owner IS NULL OR v.user_id=p_owner)
 AND (trim(coalesce(p_query,''))='' OR v.title ILIKE '%'||trim(p_query)||'%' OR v.description ILIKE '%'||trim(p_query)||'%' OR EXISTS (SELECT 1 FROM unnest(v.hashtags) h WHERE h ILIKE '%'||trim(p_query)||'%'))
 ORDER BY CASE WHEN NOT p_following AND p_owner IS NULL AND trim(coalesce(p_query,''))='' THEN v.featured_until ELSE NULL END DESC NULLS LAST, v.created_at DESC,v.id DESC
 LIMIT greatest(1,least(p_limit,50)) OFFSET greatest(0,p_offset);
$$;
REVOKE ALL ON FUNCTION public.browse_social_videos(boolean,uuid,text,integer,integer) FROM public;
GRANT EXECUTE ON FUNCTION public.browse_social_videos(boolean,uuid,text,integer,integer) TO anon,authenticated,service_role;
CREATE INDEX IF NOT EXISTS follows_follower_following_social_idx ON public.follows(follower_id,following_id);
ALTER TABLE public.notifications ADD COLUMN actor_id uuid;
CREATE OR REPLACE FUNCTION public.notify_social_event() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE actor uuid; recipient uuid; kind text; heading text; message text;
BEGIN
 IF TG_TABLE_NAME='messages' THEN actor:=NEW.sender_id; recipient:=NEW.recipient_id; kind:='message'; heading:='New message'; message:='You received a new message on Sidoo.';
 ELSIF TG_TABLE_NAME='follows' THEN actor:=NEW.follower_id; recipient:=NEW.following_id; kind:='follow'; heading:='New follower'; message:='Someone started following you on Sidoo.';
 ELSE actor:=NEW.user_id; SELECT user_id INTO recipient FROM public.videos WHERE id=NEW.video_id AND NOT is_removed;
 IF TG_TABLE_NAME='video_likes' THEN kind:='like'; heading:='New like'; message:='Someone liked your video on Sidoo.'; ELSE kind:='comment'; heading:='New comment'; message:='Someone commented on your video on Sidoo.'; END IF;
 END IF;
 IF recipient IS NULL OR recipient=actor THEN RETURN NEW; END IF;
 IF EXISTS(SELECT 1 FROM public.user_blocks WHERE (blocker_id=recipient AND blocked_id=actor) OR (blocker_id=actor AND blocked_id=recipient)) THEN RETURN NEW; END IF;
 IF EXISTS(SELECT 1 FROM public.profiles WHERE id IN (actor,recipient) AND is_banned) THEN RETURN NEW; END IF;
 INSERT INTO public.notifications(user_id,type,title,body,actor_id) VALUES(recipient,kind,heading,message,actor);
 RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.notify_social_event() FROM PUBLIC,anon,authenticated;