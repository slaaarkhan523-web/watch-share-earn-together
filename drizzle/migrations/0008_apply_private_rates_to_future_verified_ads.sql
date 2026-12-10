CREATE OR REPLACE FUNCTION public.credit_verified_ad_view(p_transaction_id text,p_creator_id uuid,p_viewer_id uuid,p_video_id uuid,p_watch_seconds integer,p_completed boolean,p_provider_verified boolean,p_ad_format text DEFAULT 'interstitial') RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_creator public.profiles%rowtype; v_rate numeric; v_tx text:=trim(p_transaction_id); inserted_id uuid;
BEGIN
 IF p_provider_verified IS DISTINCT FROM true OR v_tx IS NULL OR length(v_tx)<8 OR p_creator_id IS NULL OR p_video_id IS NULL THEN RETURN 0; END IF;
 IF p_completed IS DISTINCT FROM true AND (p_watch_seconds IS NULL OR p_watch_seconds<10) THEN RETURN 0; END IF;
 IF p_viewer_id=p_creator_id OR p_ad_format IS NULL OR p_ad_format NOT IN ('interstitial','native','rewarded') THEN RETURN 0; END IF;
 IF p_viewer_id IS NOT NULL AND EXISTS(SELECT 1 FROM public.vip_memberships WHERE user_id=p_viewer_id AND active) THEN RETURN 0; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.app_settings WHERE id=1 AND earning_enabled AND ads_enabled AND CASE p_ad_format WHEN 'interstitial' THEN interstitial_enabled WHEN 'native' THEN native_enabled ELSE rewarded_enabled END) THEN RETURN 0; END IF;
 SELECT * INTO v_creator FROM public.profiles WHERE id=p_creator_id FOR UPDATE;
 IF NOT FOUND OR v_creator.is_banned OR v_creator.earning_disabled OR NOT public.earning_unlocked(p_creator_id) THEN RETURN 0; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.videos WHERE id=p_video_id AND user_id=p_creator_id AND NOT is_removed AND moderation_status='approved') THEN RETURN 0; END IF;
 SELECT coalesce((SELECT creator_rate_usd FROM public.user_earning_rates WHERE user_id=p_creator_id),(SELECT creator_rate_usd FROM public.earning_rate_settings WHERE id=1),0.0005) INTO v_rate;
 IF v_rate<=0 THEN RETURN 0; END IF;
 INSERT INTO public.ad_revenue_events(transaction_id,creator_id,viewer_id,video_id,ad_format,watch_seconds,completed,total_revenue_usd,creator_revenue_usd,admin_revenue_usd)
 VALUES(v_tx,p_creator_id,p_viewer_id,p_video_id,p_ad_format,greatest(coalesce(p_watch_seconds,0),0),coalesce(p_completed,false),v_rate*2,v_rate,v_rate)
 ON CONFLICT(transaction_id) DO NOTHING RETURNING id INTO inserted_id;
 IF inserted_id IS NULL THEN RETURN 0; END IF;
 UPDATE public.profiles SET cash_balance_usd=cash_balance_usd+v_rate,total_ad_earnings_usd=total_ad_earnings_usd+v_rate WHERE id=p_creator_id;
 UPDATE public.app_settings SET admob_total_revenue_usd=admob_total_revenue_usd+v_rate*2,admob_daily_revenue_usd=admob_daily_revenue_usd+v_rate*2,admob_impressions=admob_impressions+1,updated_at=now() WHERE id=1;
 RETURN v_rate;
END $$;
REVOKE ALL ON FUNCTION public.credit_verified_ad_view(text,uuid,uuid,uuid,integer,boolean,boolean,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.credit_verified_ad_view(text,uuid,uuid,uuid,integer,boolean,boolean,text) TO service_role;
CREATE OR REPLACE FUNCTION public.get_earning_overview() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE v_user uuid:=auth.uid(); v_profile public.profiles%rowtype; v_settings public.app_settings%rowtype; v_followers integer; v_views bigint; v_likes bigint; v_active integer; v_pending numeric; v_ad_views integer; v_rate numeric;
BEGIN
 IF v_user IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
 SELECT * INTO v_profile FROM public.profiles WHERE id=v_user; SELECT * INTO v_settings FROM public.app_settings WHERE id=1;
 SELECT count(*) INTO v_followers FROM public.follows WHERE following_id=v_user;
 SELECT coalesce(sum(views_count),0),coalesce(sum(likes_count),0) INTO v_views,v_likes FROM public.videos WHERE user_id=v_user AND is_removed=false;
 SELECT count(*) INTO v_active FROM public.referrals WHERE inviter_id=v_user AND activated_at IS NOT NULL AND last_active_at>=now()-interval '15 days';
 SELECT coalesce(sum(usd_amount),0) INTO v_pending FROM public.withdraw_requests WHERE user_id=v_user AND status IN ('pending','waiting_approval');
 SELECT count(*) INTO v_ad_views FROM public.ad_revenue_events WHERE creator_id=v_user;
 SELECT coalesce((SELECT creator_rate_usd FROM public.user_earning_rates WHERE user_id=v_user),(SELECT creator_rate_usd FROM public.earning_rate_settings WHERE id=1),0.0005) INTO v_rate;
 RETURN jsonb_build_object('stats',jsonb_build_object('followers',v_followers,'likes',v_likes,'views',v_views,'activeReferrals',v_active), 'cashBalanceUsd',v_profile.cash_balance_usd,'totalAdEarningsUsd',v_profile.total_ad_earnings_usd,'pendingUsd',v_pending,'totalAdViews',v_ad_views,'earningEnabled',v_settings.earning_enabled,'userEarningEnabled',NOT v_profile.earning_disabled AND v_rate>0,'bannerText',v_settings.earning_banner_text,
 'referrals',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id,'name',coalesce(nullif(p.display_name,''),p.username),'joinedAt',r.joined_at,'lastActiveAt',r.last_active_at,'watchedVideos',r.watched_videos,'status',CASE WHEN r.activated_at IS NOT NULL AND r.last_active_at>=now()-interval '15 days' THEN 'active' ELSE 'inactive' END) ORDER BY r.joined_at DESC),'[]'::jsonb) FROM public.referrals r JOIN public.profiles p ON p.id=r.referred_user_id WHERE r.inviter_id=v_user));
END $$;
CREATE OR REPLACE FUNCTION public.validate_cash_withdrawal_rate() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE rate numeric; BEGIN
 SELECT coalesce((SELECT creator_rate_usd FROM public.user_earning_rates WHERE user_id=NEW.user_id),(SELECT creator_rate_usd FROM public.earning_rate_settings WHERE id=1),0.0005) INTO rate;
 IF rate<=0 THEN RAISE EXCEPTION 'Earning is paused for this account'; END IF; RETURN NEW; END $$;
CREATE TRIGGER cash_withdrawal_rate BEFORE INSERT ON public.withdraw_requests FOR EACH ROW EXECUTE FUNCTION public.validate_cash_withdrawal_rate();
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='profiles') THEN ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles; END IF; IF NOT EXISTS(SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='app_settings') THEN ALTER PUBLICATION supabase_realtime ADD TABLE public.app_settings; END IF; END $$;
