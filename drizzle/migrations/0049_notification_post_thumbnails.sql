ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS video_id uuid REFERENCES public.videos(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS notifications_video_id_idx ON public.notifications(video_id);
CREATE OR REPLACE FUNCTION public.notify_social_event() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid; recipient uuid; kind text; heading text; message text; post_id uuid;
BEGIN
IF TG_TABLE_NAME='messages' THEN actor:=NEW.sender_id;recipient:=NEW.recipient_id;kind:='message';heading:='New message';message:='You received a new message on Sidoo.';
ELSIF TG_TABLE_NAME='follows' THEN actor:=NEW.follower_id;recipient:=NEW.following_id;kind:='follow';heading:='New follower';message:='Someone started following you on Sidoo.';
ELSE actor:=NEW.user_id;post_id:=NEW.video_id;SELECT user_id INTO recipient FROM public.videos WHERE id=NEW.video_id AND NOT is_removed;
IF TG_TABLE_NAME='video_likes' THEN kind:='like';heading:='New like';message:='Someone liked your video on Sidoo.';ELSE kind:='comment';heading:='New comment';message:='Someone commented on your video on Sidoo.';END IF;
END IF;
IF recipient IS NULL OR recipient=actor THEN RETURN NEW;END IF;
IF EXISTS(SELECT 1 FROM public.user_blocks WHERE (blocker_id=recipient AND blocked_id=actor) OR (blocker_id=actor AND blocked_id=recipient)) THEN RETURN NEW;END IF;
IF EXISTS(SELECT 1 FROM public.profiles WHERE id IN(actor,recipient) AND is_banned) THEN RETURN NEW;END IF;
INSERT INTO public.notifications(user_id,type,title,body,actor_id,video_id) VALUES(recipient,kind,heading,message,actor,post_id);
RETURN NEW;
END;$$;