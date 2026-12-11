-- Run with a privileged SQL test runner. Everything is rolled back, including
-- generated notifications and counter changes; no user receives a test alert.
BEGIN;
DO $$
DECLARE actor uuid; recipient uuid; video uuid; n bigint; start_at timestamptz := transaction_timestamp();
BEGIN
  SELECT p.id, q.id INTO actor, recipient FROM public.profiles p CROSS JOIN public.profiles q
  WHERE p.id<>q.id AND NOT p.is_banned AND NOT q.is_banned
    AND NOT EXISTS(SELECT 1 FROM public.follows f WHERE f.follower_id=p.id AND f.following_id=q.id)
    AND NOT EXISTS(SELECT 1 FROM public.user_blocks b WHERE (b.blocker_id=p.id AND b.blocked_id=q.id) OR (b.blocker_id=q.id AND b.blocked_id=p.id))
  LIMIT 1;
  IF actor IS NULL THEN RAISE EXCEPTION 'Test requires two unblocked active profiles'; END IF;
  INSERT INTO public.videos(user_id,title,video_url) VALUES(recipient,'Temporary notification test','https://example.invalid/test.mp4') RETURNING id INTO video;
  INSERT INTO public.messages(sender_id,recipient_id,content) VALUES(actor,recipient,'Temporary notification test');
  SELECT count(*) INTO n FROM public.notifications WHERE user_id=recipient AND type='message' AND created_at >= start_at;
  IF n<>1 THEN RAISE EXCEPTION 'Message must create one recipient alert, got %',n; END IF;
  INSERT INTO public.video_likes(video_id,user_id) VALUES(video,actor);
  SELECT count(*) INTO n FROM public.notifications WHERE user_id=recipient AND type='like' AND created_at >= start_at;
  IF n<>1 THEN RAISE EXCEPTION 'Like must create one recipient alert, got %',n; END IF;
  INSERT INTO public.video_comments(video_id,user_id,content) VALUES(video,actor,'Temporary notification test');
  SELECT count(*) INTO n FROM public.notifications WHERE user_id=recipient AND type='comment' AND created_at >= start_at;
  IF n<>1 THEN RAISE EXCEPTION 'Comment must create one recipient alert, got %',n; END IF;
  -- Own likes must not notify the creator.
  INSERT INTO public.video_likes(video_id,user_id) VALUES(video,recipient);
  SELECT count(*) INTO n FROM public.notifications WHERE user_id=recipient AND type='like' AND created_at >= start_at;
  IF n<>1 THEN RAISE EXCEPTION 'Self-like created an alert'; END IF;
  -- Only test a new follow; existing relationships are not removed or changed.
  IF NOT EXISTS(SELECT 1 FROM public.follows WHERE follower_id=actor AND following_id=recipient) THEN
    INSERT INTO public.follows(follower_id,following_id) VALUES(actor,recipient);
    SELECT count(*) INTO n FROM public.notifications WHERE user_id=recipient AND type='follow' AND created_at >= start_at;
    IF n<>1 THEN RAISE EXCEPTION 'Follow must create one recipient alert, got %',n; END IF;
  END IF;
  INSERT INTO public.user_blocks(blocker_id,blocked_id) VALUES(recipient,actor);
  INSERT INTO public.messages(sender_id,recipient_id,content) VALUES(actor,recipient,'Blocked notification test');
  SELECT count(*) INTO n FROM public.notifications WHERE user_id=recipient AND type='message' AND created_at >= start_at;
  IF n<>1 THEN RAISE EXCEPTION 'Blocked account created an alert'; END IF;
END $$;
ROLLBACK;
