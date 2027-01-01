CREATE OR REPLACE FUNCTION public.enforce_daily_upload_limit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE lim integer; used_count integer; d date := (now() AT TIME ZONE 'Asia/Karachi')::date; kind text := coalesce(NEW.post_type,'video'); BEGIN
IF EXISTS(select 1 from public.profiles where id=NEW.user_id and is_banned) THEN RAISE EXCEPTION 'Your account is blocked'; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended(NEW.user_id::text,0));
SELECT CASE kind WHEN 'text' THEN text_limit WHEN 'photo' THEN photo_limit ELSE video_limit END INTO lim FROM public.post_limit_settings WHERE id=1;
SELECT used INTO used_count FROM public.post_daily_usage WHERE user_id=NEW.user_id AND post_day=d AND post_type=kind;
IF coalesce(used_count,0) >= coalesce(lim,1) THEN RAISE EXCEPTION 'You have used today''s % post. You can post again tomorrow.',kind; END IF;
NEW.created_at:=now(); RETURN NEW; END $$;
CREATE FUNCTION public.record_successful_post() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
INSERT INTO public.post_daily_usage(user_id,post_day,post_type,used) VALUES(NEW.user_id,(NEW.created_at AT TIME ZONE 'Asia/Karachi')::date,coalesce(NEW.post_type,'video'),1) ON CONFLICT(user_id,post_day,post_type) DO UPDATE SET used=post_daily_usage.used+1;
RETURN NEW; END $$;
CREATE TRIGGER record_successful_post AFTER INSERT ON public.videos FOR EACH ROW EXECUTE FUNCTION public.record_successful_post();