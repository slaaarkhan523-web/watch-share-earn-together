CREATE OR REPLACE FUNCTION public.notify_social_event() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE actor uuid; recipient uuid; kind text; heading text; message text;
BEGIN
 IF TG_TABLE_NAME='messages' THEN actor:=NEW.sender_id; recipient:=NEW.recipient_id; kind:='message'; heading:='New message'; message:='You received a new message on Sidoo.';
 ELSIF TG_TABLE_NAME='follows' THEN actor:=NEW.follower_id; recipient:=NEW.following_id; kind:='follow'; heading:='New follower'; message:='Someone started following you on Sidoo.';
 ELSE actor:=NEW.user_id; SELECT user_id INTO recipient FROM public.videos WHERE id=NEW.video_id AND NOT is_removed;
 IF TG_TABLE_NAME='video_likes' THEN kind:='like'; heading:='New like'; message:='Someone liked your video on Sidoo.'; ELSE kind:='comment'; heading:='New comment'; message:='Someone commented on your video on Sidoo.'; END IF;
 END IF;
 IF recipient IS NULL OR recipient=actor THEN RETURN NEW; END IF;
 IF EXISTS(SELECT 1 FROM public.user_blocks WHERE (user_id=recipient AND blocked_user_id=actor) OR (user_id=actor AND blocked_user_id=recipient)) THEN RETURN NEW; END IF;
 IF EXISTS(SELECT 1 FROM public.profiles WHERE id IN (actor,recipient) AND is_banned) THEN RETURN NEW; END IF;
 INSERT INTO public.notifications(user_id,type,title,body) VALUES(recipient,kind,heading,message);
 RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.notify_social_event() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER notify_message AFTER INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.notify_social_event();
CREATE TRIGGER notify_follow AFTER INSERT ON public.follows FOR EACH ROW EXECUTE FUNCTION public.notify_social_event();
CREATE TRIGGER notify_like AFTER INSERT ON public.video_likes FOR EACH ROW EXECUTE FUNCTION public.notify_social_event();
CREATE TRIGGER notify_comment AFTER INSERT ON public.video_comments FOR EACH ROW EXECUTE FUNCTION public.notify_social_event();
REVOKE INSERT, UPDATE ON public.notifications FROM authenticated;
GRANT UPDATE(is_read) ON public.notifications TO authenticated;
