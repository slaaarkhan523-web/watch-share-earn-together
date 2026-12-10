REVOKE ALL ON public.earning_rate_settings,public.user_earning_rates FROM anon;
REVOKE SELECT ON public.ad_revenue_events FROM anon,authenticated;
DO $$ DECLARE f regprocedure; d text; BEGIN FOREACH f IN ARRAY ARRAY['public.earning_unlocked(uuid)'::regprocedure,'public.get_earning_overview()'::regprocedure] LOOP SELECT pg_get_functiondef(f) INTO d; d:=replace(replace(d,'last_active_at >= now()-interval ''15 days''','last_active_at > now()-interval ''15 days'''),'last_active_at>=now()-interval ''15 days''','last_active_at>now()-interval ''15 days'''); EXECUTE d; END LOOP; END $$;
CREATE OR REPLACE FUNCTION public.get_post_earnings() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('videoId',v.id,'earnedUsd',coalesce(e.earned,0))),'[]'::jsonb) FROM (SELECT id FROM public.videos WHERE user_id=auth.uid() ORDER BY created_at DESC LIMIT 100)v LEFT JOIN LATERAL(SELECT sum(creator_revenue_usd) AS earned FROM public.ad_revenue_events WHERE creator_id=auth.uid() AND video_id=v.id)e ON true); END $$;
CREATE OR REPLACE FUNCTION public.get_single_post_earning(p_video_id uuid) RETURNS numeric LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM public.videos WHERE id=p_video_id AND user_id=auth.uid()) THEN RAISE EXCEPTION 'This post does not belong to you'; END IF;
 RETURN (SELECT coalesce(sum(creator_revenue_usd),0) FROM public.ad_revenue_events WHERE video_id=p_video_id AND creator_id=auth.uid()); END $$;
REVOKE ALL ON FUNCTION public.get_single_post_earning(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_single_post_earning(uuid) TO authenticated,service_role;
