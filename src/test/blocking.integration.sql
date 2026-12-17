-- Run with a privileged SQL test runner. Everything is rolled back.
-- Checks that a blocked person cannot message, comment on, follow or see the person who blocked them.
BEGIN;
DO $$
DECLARE owner_id uuid; other uuid; video uuid; n bigint; failed boolean;
BEGIN
  SELECT p.id, q.id INTO owner_id, other FROM public.profiles p CROSS JOIN public.profiles q
  WHERE p.id<>q.id AND NOT p.is_banned AND NOT q.is_banned
    AND NOT public.has_role(q.id,'admin')
    AND NOT EXISTS(SELECT 1 FROM public.user_blocks b WHERE (b.blocker_id=p.id AND b.blocked_id=q.id) OR (b.blocker_id=q.id AND b.blocked_id=p.id))
  LIMIT 1;
  IF owner_id IS NULL THEN RAISE EXCEPTION 'Test requires two unblocked active profiles'; END IF;
  INSERT INTO public.videos(user_id,title,video_url) VALUES(owner_id,'Temporary block test','https://example.invalid/test.mp4') RETURNING id INTO video;
  INSERT INTO public.follows(follower_id,following_id) VALUES(other,owner_id) ON CONFLICT DO NOTHING;
  INSERT INTO public.user_blocks(blocker_id,blocked_id) VALUES(owner_id,other);
  SELECT count(*) INTO n FROM public.follows WHERE follower_id=other AND following_id=owner_id;
  IF n<>0 THEN RAISE EXCEPTION 'Blocking must remove the blocked follow'; END IF;

  PERFORM set_config('request.jwt.claims', json_build_object('sub',other,'role','authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  failed := false; BEGIN INSERT INTO public.messages(sender_id,recipient_id,content) VALUES(other,owner_id,'x'); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  IF NOT failed THEN RAISE EXCEPTION 'Blocked person sent a message'; END IF;
  failed := false; BEGIN INSERT INTO public.video_comments(video_id,user_id,content) VALUES(video,other,'x'); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  IF NOT failed THEN RAISE EXCEPTION 'Blocked person commented'; END IF;
  failed := false; BEGIN INSERT INTO public.follows(follower_id,following_id) VALUES(other,owner_id); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  IF NOT failed THEN RAISE EXCEPTION 'Blocked person followed'; END IF;
  SELECT count(*) INTO n FROM public.profiles_public WHERE id=owner_id;
  IF n<>0 THEN RAISE EXCEPTION 'Blocked person can see the profile'; END IF;
  SELECT (SELECT count(*) FROM public.videos WHERE id=video)+(SELECT count(*) FROM public.discovery_videos WHERE user_id=owner_id) INTO n;
  IF n<>0 THEN RAISE EXCEPTION 'Blocked person can see the videos'; END IF;

  -- The person who blocked is unaffected, and so is everyone else.
  PERFORM set_config('request.jwt.claims', json_build_object('sub',owner_id,'role','authenticated')::text, true);
  SELECT count(*) INTO n FROM public.videos WHERE id=video;
  IF n<>1 THEN RAISE EXCEPTION 'Owner lost their own video'; END IF;
  SELECT count(*) INTO n FROM public.profiles_public WHERE id=owner_id;
  IF n<>1 THEN RAISE EXCEPTION 'Owner lost their own profile'; END IF;
  RESET ROLE;
END $$;
ROLLBACK;
