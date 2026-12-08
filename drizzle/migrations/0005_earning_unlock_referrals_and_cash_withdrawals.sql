ALTER TABLE public.app_settings
  ADD COLUMN IF NOT EXISTS earning_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS earning_banner_text text NOT NULL DEFAULT 'Earning Coming Soon';

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS earning_disabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS cash_balance_usd numeric(14,4) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_ad_earnings_usd numeric(14,4) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_active_at timestamptz NOT NULL DEFAULT now();

UPDATE public.profiles SET last_active_at = created_at WHERE last_active_at IS DISTINCT FROM created_at;

ALTER TABLE public.withdraw_requests
  ADD COLUMN IF NOT EXISTS usd_amount numeric(14,2) NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_referral_code_unique_idx ON public.profiles (referral_code) WHERE referral_code IS NOT NULL;
CREATE INDEX IF NOT EXISTS follows_following_id_idx ON public.follows (following_id);
CREATE INDEX IF NOT EXISTS videos_user_unlock_stats_idx ON public.videos (user_id, is_removed) INCLUDE (views_count, likes_count);

CREATE TABLE public.referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inviter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  referred_user_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  watched_videos integer NOT NULL DEFAULT 0 CHECK (watched_videos BETWEEN 0 AND 3),
  joined_at timestamptz NOT NULL DEFAULT now(),
  last_active_at timestamptz NOT NULL DEFAULT now(),
  activated_at timestamptz,
  first_rewarded_at timestamptz
);
GRANT SELECT ON public.referrals TO authenticated;
GRANT ALL ON public.referrals TO service_role;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view their own referral relationships"
ON public.referrals FOR SELECT TO authenticated
USING (inviter_id = auth.uid() OR referred_user_id = auth.uid());
CREATE INDEX referrals_inviter_activity_idx ON public.referrals (inviter_id, activated_at, last_active_at);

CREATE TABLE public.user_devices (
  device_hash text NOT NULL,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (device_hash, user_id)
);
GRANT ALL ON public.user_devices TO service_role;
ALTER TABLE public.user_devices ENABLE ROW LEVEL SECURITY;
CREATE INDEX user_devices_user_idx ON public.user_devices (user_id);

CREATE TABLE public.referral_watch_videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_id uuid NOT NULL REFERENCES public.referrals(id) ON DELETE CASCADE,
  video_id uuid NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  watched_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (referral_id, video_id)
);
GRANT ALL ON public.referral_watch_videos TO service_role;
ALTER TABLE public.referral_watch_videos ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.ad_revenue_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id text NOT NULL UNIQUE,
  creator_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  viewer_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  video_id uuid REFERENCES public.videos(id) ON DELETE SET NULL,
  ad_format text NOT NULL,
  watch_seconds integer NOT NULL,
  completed boolean NOT NULL,
  total_revenue_usd numeric(12,6) NOT NULL,
  creator_revenue_usd numeric(12,6) NOT NULL,
  admin_revenue_usd numeric(12,6) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.ad_revenue_events TO authenticated;
GRANT ALL ON public.ad_revenue_events TO service_role;
ALTER TABLE public.ad_revenue_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Creators and admins can view verified ad revenue"
ON public.ad_revenue_events FOR SELECT TO authenticated
USING (creator_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE INDEX ad_revenue_events_creator_date_idx ON public.ad_revenue_events (creator_id, created_at);

INSERT INTO public.referrals (inviter_id, referred_user_id, joined_at, last_active_at)
SELECT p.referred_by, p.id, p.created_at, p.last_active_at
FROM public.profiles p
WHERE p.referred_by IS NOT NULL AND p.referred_by <> p.id
  AND EXISTS (SELECT 1 FROM public.profiles inviter WHERE inviter.id = p.referred_by)
ON CONFLICT (referred_user_id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.guard_moderation_fields()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user NOT IN ('postgres','service_role') AND NOT coalesce(public.has_role((select auth.uid()),'admin'),false) THEN
    IF TG_TABLE_NAME='profiles' AND (to_jsonb(NEW)->'is_banned') IS DISTINCT FROM (to_jsonb(OLD)->'is_banned') THEN
      RAISE EXCEPTION 'Only administrators can change blocked status';
    END IF;
    IF TG_TABLE_NAME='profiles' AND (
      (to_jsonb(NEW)->'earning_disabled') IS DISTINCT FROM (to_jsonb(OLD)->'earning_disabled') OR
      (to_jsonb(NEW)->'cash_balance_usd') IS DISTINCT FROM (to_jsonb(OLD)->'cash_balance_usd') OR
      (to_jsonb(NEW)->'total_ad_earnings_usd') IS DISTINCT FROM (to_jsonb(OLD)->'total_ad_earnings_usd') OR
      (to_jsonb(NEW)->'referred_by') IS DISTINCT FROM (to_jsonb(OLD)->'referred_by') OR
      (to_jsonb(NEW)->'referral_code') IS DISTINCT FROM (to_jsonb(OLD)->'referral_code') OR
      (to_jsonb(NEW)->'last_active_at') IS DISTINCT FROM (to_jsonb(OLD)->'last_active_at')
    ) THEN RAISE EXCEPTION 'Earning and referral fields require verified server updates'; END IF;
    IF TG_TABLE_NAME='videos' AND ((to_jsonb(NEW)->'moderation_status') IS DISTINCT FROM (to_jsonb(OLD)->'moderation_status') OR (to_jsonb(NEW)->'is_removed') IS DISTINCT FROM (to_jsonb(OLD)->'is_removed')) THEN
      RAISE EXCEPTION 'Only administrators can moderate videos';
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.validate_admin_remote_config()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.daily_upload_limit NOT IN (0,1,2,3,5,10) THEN RAISE EXCEPTION 'Invalid upload limit'; END IF;
  IF NEW.minimum_withdraw_coins < 0 OR NEW.coins_per_1000_pkr <= 0 THEN RAISE EXCEPTION 'Invalid earning or withdrawal rate'; END IF;
  IF length(trim(NEW.app_name))=0 OR length(NEW.app_name)>60 THEN RAISE EXCEPTION 'Invalid app name'; END IF;
  IF length(trim(NEW.earning_banner_text))=0 OR length(NEW.earning_banner_text)>160 THEN RAISE EXCEPTION 'Invalid earning banner text'; END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.enforce_withdraw_minimum()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE minimum integer;
BEGIN
  IF NEW.usd_amount > 0 THEN
    IF NEW.usd_amount < 2 THEN RAISE EXCEPTION 'Minimum withdrawal is $2'; END IF;
    NEW.pkr_amount := round(NEW.usd_amount * 275, 2);
    NEW.coins_amount := 0;
  ELSE
    SELECT minimum_withdraw_coins INTO minimum FROM public.app_settings WHERE id=1;
    IF NEW.coins_amount < coalesce(minimum,0) THEN RAISE EXCEPTION 'Amount is below the minimum withdrawal'; END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.earning_unlocked(p_user_id uuid)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_followers integer; v_views bigint; v_likes bigint; v_referrals integer;
BEGIN
  SELECT count(*) INTO v_followers FROM public.follows WHERE following_id=p_user_id;
  SELECT coalesce(sum(views_count),0), coalesce(sum(likes_count),0) INTO v_views,v_likes
  FROM public.videos WHERE user_id=p_user_id AND is_removed=false;
  SELECT count(*) INTO v_referrals FROM public.referrals
  WHERE inviter_id=p_user_id AND activated_at IS NOT NULL AND last_active_at >= now()-interval '15 days';
  RETURN v_followers>=500 AND v_likes>=2000 AND v_views>=10000 AND v_referrals>=5;
END $$;
REVOKE ALL ON FUNCTION public.earning_unlocked(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.earning_unlocked(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.activate_referral_if_eligible(p_referral_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_inviter uuid;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.referrals r JOIN public.profiles p ON p.id=r.referred_user_id
    WHERE r.id=p_referral_id AND r.watched_videos>=3
      AND length(trim(p.display_name))>0 AND length(trim(p.bio))>0 AND length(trim(coalesce(p.avatar_url,'')))>0
  ) THEN RETURN; END IF;

  UPDATE public.referrals r
  SET activated_at=coalesce(activated_at,now()), first_rewarded_at=now()
  FROM public.profiles p
  WHERE r.id=p_referral_id AND p.id=r.referred_user_id AND r.first_rewarded_at IS NULL
    AND r.watched_videos>=3 AND length(trim(p.display_name))>0 AND length(trim(p.bio))>0 AND length(trim(coalesce(p.avatar_url,'')))>0
  RETURNING r.inviter_id INTO v_inviter;

  IF FOUND THEN
    UPDATE public.profiles SET coins_balance=coins_balance+500, total_earned_coins=total_earned_coins+500 WHERE id=v_inviter;
    INSERT INTO public.coin_transactions(user_id,amount,type,description)
    VALUES(v_inviter,500,'referral_active','Referral became Active for the first time (+500 Coins)');
  ELSE
    UPDATE public.referrals SET activated_at=coalesce(activated_at,now()) WHERE id=p_referral_id;
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.activate_referral_if_eligible(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.activate_referral_if_eligible(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.claim_referral(p_code text, p_device_id text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_user uuid:=auth.uid(); v_inviter uuid; v_hash text; v_user_phone text; v_inviter_phone text;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF p_device_id IS NULL OR length(p_device_id)<16 OR length(p_device_id)>128 THEN RETURN 'missing_device'; END IF;
  IF EXISTS(SELECT 1 FROM public.referrals WHERE referred_user_id=v_user) THEN RETURN 'already_claimed'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=v_user AND created_at>=now()-interval '7 days') THEN RETURN 'not_eligible'; END IF;
  SELECT id INTO v_inviter FROM public.profiles WHERE referral_code=upper(trim(p_code)) LIMIT 1;
  IF v_inviter IS NULL THEN RETURN 'invalid_code'; END IF;
  IF v_inviter=v_user THEN RETURN 'self_referral'; END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(v_user::text,42));
  IF EXISTS(SELECT 1 FROM public.referrals WHERE referred_user_id=v_user) THEN RETURN 'already_claimed'; END IF;
  v_hash:=md5(p_device_id);
  IF EXISTS(SELECT 1 FROM public.user_devices WHERE device_hash=v_hash AND user_id<>v_user) THEN RETURN 'same_device'; END IF;
  SELECT phone INTO v_user_phone FROM auth.users WHERE id=v_user;
  SELECT phone INTO v_inviter_phone FROM auth.users WHERE id=v_inviter;
  IF nullif(v_user_phone,'') IS NOT NULL AND v_user_phone=v_inviter_phone THEN RETURN 'same_phone'; END IF;

  INSERT INTO public.user_devices(device_hash,user_id) VALUES(v_hash,v_user)
  ON CONFLICT(device_hash,user_id) DO UPDATE SET last_seen_at=now();
  INSERT INTO public.referrals(inviter_id,referred_user_id) VALUES(v_inviter,v_user);
  UPDATE public.profiles SET referred_by=v_inviter,last_active_at=now() WHERE id=v_user;
  RETURN 'claimed';
END $$;
REVOKE ALL ON FUNCTION public.claim_referral(text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_referral(text,text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.touch_user_activity(p_device_id text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_user uuid:=auth.uid(); v_referral uuid;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF p_device_id IS NOT NULL AND length(p_device_id) BETWEEN 16 AND 128 THEN
    INSERT INTO public.user_devices(device_hash,user_id) VALUES(md5(p_device_id),v_user)
    ON CONFLICT(device_hash,user_id) DO UPDATE SET last_seen_at=now();
  END IF;
  UPDATE public.profiles SET last_active_at=now() WHERE id=v_user;
  UPDATE public.referrals SET last_active_at=now() WHERE referred_user_id=v_user RETURNING id INTO v_referral;
  IF v_referral IS NOT NULL THEN PERFORM public.activate_referral_if_eligible(v_referral); END IF;
END $$;
REVOKE ALL ON FUNCTION public.touch_user_activity(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.touch_user_activity(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.record_referral_video_watch(p_video_id uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_user uuid:=auth.uid(); v_referral uuid; v_count integer; v_inserted uuid;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.videos WHERE id=p_video_id AND is_removed=false) THEN RETURN 0; END IF;
  SELECT id INTO v_referral FROM public.referrals WHERE referred_user_id=v_user;
  IF v_referral IS NULL THEN RETURN 0; END IF;
  INSERT INTO public.referral_watch_videos(referral_id,video_id) VALUES(v_referral,p_video_id)
  ON CONFLICT(referral_id,video_id) DO NOTHING RETURNING id INTO v_inserted;
  SELECT count(*) INTO v_count FROM public.referral_watch_videos WHERE referral_id=v_referral;
  UPDATE public.referrals SET watched_videos=least(3,v_count),last_active_at=now() WHERE id=v_referral;
  UPDATE public.profiles SET last_active_at=now() WHERE id=v_user;
  PERFORM public.activate_referral_if_eligible(v_referral);
  RETURN least(3,v_count);
END $$;
REVOKE ALL ON FUNCTION public.record_referral_video_watch(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_referral_video_watch(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_earning_overview()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_user uuid:=auth.uid(); v_profile public.profiles%rowtype; v_settings public.app_settings%rowtype;
  v_followers integer; v_views bigint; v_likes bigint; v_active integer; v_pending numeric; v_ad_views integer;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  SELECT * INTO v_profile FROM public.profiles WHERE id=v_user;
  SELECT * INTO v_settings FROM public.app_settings WHERE id=1;
  SELECT count(*) INTO v_followers FROM public.follows WHERE following_id=v_user;
  SELECT coalesce(sum(views_count),0),coalesce(sum(likes_count),0) INTO v_views,v_likes FROM public.videos WHERE user_id=v_user AND is_removed=false;
  SELECT count(*) INTO v_active FROM public.referrals WHERE inviter_id=v_user AND activated_at IS NOT NULL AND last_active_at>=now()-interval '15 days';
  SELECT coalesce(sum(usd_amount),0) INTO v_pending FROM public.withdraw_requests WHERE user_id=v_user AND status IN ('pending','waiting_approval');
  SELECT count(*) INTO v_ad_views FROM public.ad_revenue_events WHERE creator_id=v_user;
  RETURN jsonb_build_object(
    'stats',jsonb_build_object('followers',v_followers,'likes',v_likes,'views',v_views,'activeReferrals',v_active),
    'cashBalanceUsd',v_profile.cash_balance_usd,
    'totalAdEarningsUsd',v_profile.total_ad_earnings_usd,
    'pendingUsd',v_pending,
    'totalAdViews',v_ad_views,
    'earningEnabled',v_settings.earning_enabled,
    'userEarningEnabled',NOT v_profile.earning_disabled,
    'bannerText',v_settings.earning_banner_text,
    'referrals',(SELECT coalesce(jsonb_agg(jsonb_build_object(
      'id',r.id,'name',coalesce(nullif(p.display_name,''),p.username),'joinedAt',r.joined_at,
      'lastActiveAt',r.last_active_at,'watchedVideos',r.watched_videos,
      'status',CASE WHEN r.activated_at IS NOT NULL AND r.last_active_at>=now()-interval '15 days' THEN 'active' ELSE 'inactive' END
    ) ORDER BY r.joined_at DESC),'[]'::jsonb) FROM public.referrals r JOIN public.profiles p ON p.id=r.referred_user_id WHERE r.inviter_id=v_user)
  );
END $$;
REVOKE ALL ON FUNCTION public.get_earning_overview() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_earning_overview() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.request_cash_withdrawal(p_usd_amount numeric,p_method text,p_account_number text,p_account_title text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_user uuid:=auth.uid(); v_profile public.profiles%rowtype; v_amount numeric:=round(p_usd_amount,2); v_pending numeric; v_id uuid;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF v_amount<2 OR v_amount>1000000 THEN RAISE EXCEPTION 'Minimum withdrawal is $2 (Rs. 550)'; END IF;
  IF p_method NOT IN ('JazzCash','Easypaisa','Bank Transfer') THEN RAISE EXCEPTION 'Choose JazzCash, Easypaisa, or Bank Transfer'; END IF;
  IF length(trim(p_account_number))<3 OR length(trim(p_account_number))>80 OR length(trim(p_account_title))<2 OR length(trim(p_account_title))>120 THEN RAISE EXCEPTION 'Enter a valid account number and title'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.app_settings WHERE id=1 AND earning_enabled) THEN RAISE EXCEPTION 'Withdraw will open when Admin turns ON Earning'; END IF;
  SELECT * INTO v_profile FROM public.profiles WHERE id=v_user FOR UPDATE;
  IF v_profile.earning_disabled THEN RAISE EXCEPTION 'Earning is paused for this account'; END IF;
  IF NOT public.earning_unlocked(v_user) THEN RAISE EXCEPTION 'Complete all four targets to unlock withdrawals'; END IF;
  SELECT coalesce(sum(usd_amount),0) INTO v_pending FROM public.withdraw_requests WHERE user_id=v_user AND status IN ('pending','waiting_approval');
  IF v_amount>greatest(v_profile.cash_balance_usd-v_pending,0) THEN RAISE EXCEPTION 'Insufficient available cash balance'; END IF;
  INSERT INTO public.withdraw_requests(user_id,coins_amount,usd_amount,pkr_amount,method,account_number,account_title,status)
  VALUES(v_user,0,v_amount,round(v_amount*275,2),p_method,trim(p_account_number),trim(p_account_title),'pending') RETURNING id INTO v_id;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.request_cash_withdrawal(numeric,text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.request_cash_withdrawal(numeric,text,text,text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.review_cash_withdrawal(p_id uuid,p_decision text,p_reason text DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_admin uuid:=auth.uid(); v_request public.withdraw_requests%rowtype; v_title text; v_body text;
BEGIN
  IF v_admin IS NULL OR NOT (public.has_role(v_admin,'admin') OR EXISTS(SELECT 1 FROM public.admin_permissions WHERE user_id=v_admin AND manage_withdraws)) THEN RAISE EXCEPTION 'Withdrawal admin access required'; END IF;
  IF p_decision NOT IN ('approved','rejected') THEN RAISE EXCEPTION 'Invalid decision'; END IF;
  SELECT * INTO v_request FROM public.withdraw_requests WHERE id=p_id FOR UPDATE;
  IF NOT FOUND OR v_request.status NOT IN ('pending','waiting_approval') OR v_request.usd_amount<=0 THEN RAISE EXCEPTION 'This cash withdrawal cannot be reviewed'; END IF;
  IF p_decision='approved' THEN
    UPDATE public.profiles SET cash_balance_usd=cash_balance_usd-v_request.usd_amount WHERE id=v_request.user_id AND cash_balance_usd>=v_request.usd_amount;
    IF NOT FOUND THEN RAISE EXCEPTION 'The user no longer has enough cash balance'; END IF;
  END IF;
  UPDATE public.withdraw_requests SET status=p_decision,approved_at=CASE WHEN p_decision='approved' THEN now() ELSE approved_at END,
    rejection_reason=CASE WHEN p_decision='rejected' THEN coalesce(nullif(trim(p_reason),''),'Rejected by admin') ELSE NULL END WHERE id=p_id;
  v_title:=CASE WHEN p_decision='approved' THEN 'Withdrawal approved' ELSE 'Withdrawal rejected' END;
  v_body:=CASE WHEN p_decision='approved' THEN 'Your approved cash balance has been deducted.' ELSE 'Your held amount is available again. Reason: '||coalesce(nullif(trim(p_reason),''),'Rejected by admin') END;
  INSERT INTO public.notifications(user_id,type,title,body) VALUES(v_request.user_id,'withdraw',v_title,v_body);
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.review_cash_withdrawal(uuid,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.review_cash_withdrawal(uuid,text,text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.credit_verified_ad_view(p_transaction_id text,p_creator_id uuid,p_viewer_id uuid,p_video_id uuid,p_watch_seconds integer,p_completed boolean,p_provider_verified boolean,p_ad_format text DEFAULT 'interstitial')
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_creator public.profiles%rowtype;
BEGIN
  IF NOT p_provider_verified OR p_transaction_id IS NULL OR length(trim(p_transaction_id))<8 THEN RETURN 0; END IF;
  IF p_watch_seconds<10 AND NOT p_completed THEN RETURN 0; END IF;
  IF p_viewer_id IS NOT NULL AND p_viewer_id=p_creator_id THEN RETURN 0; END IF;
  IF p_ad_format NOT IN ('interstitial','native','rewarded') THEN RETURN 0; END IF;
  IF EXISTS(SELECT 1 FROM public.ad_revenue_events WHERE transaction_id=p_transaction_id) THEN RETURN 0; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.app_settings WHERE id=1 AND earning_enabled) THEN RETURN 0; END IF;
  SELECT * INTO v_creator FROM public.profiles WHERE id=p_creator_id FOR UPDATE;
  IF NOT FOUND OR v_creator.earning_disabled OR NOT public.earning_unlocked(p_creator_id) THEN RETURN 0; END IF;
  IF p_video_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.videos WHERE id=p_video_id AND user_id=p_creator_id AND is_removed=false) THEN RETURN 0; END IF;
  INSERT INTO public.ad_revenue_events(transaction_id,creator_id,viewer_id,video_id,ad_format,watch_seconds,completed,total_revenue_usd,creator_revenue_usd,admin_revenue_usd)
  VALUES(trim(p_transaction_id),p_creator_id,p_viewer_id,p_video_id,p_ad_format,greatest(p_watch_seconds,0),p_completed,0.001,0.0005,0.0005);
  UPDATE public.profiles SET cash_balance_usd=cash_balance_usd+0.0005,total_ad_earnings_usd=total_ad_earnings_usd+0.0005 WHERE id=p_creator_id;
  UPDATE public.app_settings SET admob_total_revenue_usd=admob_total_revenue_usd+0.001,admob_daily_revenue_usd=admob_daily_revenue_usd+0.001,admob_impressions=admob_impressions+1,admob_ecpm=1,updated_at=now() WHERE id=1;
  RETURN 0.0005;
END $$;
REVOKE ALL ON FUNCTION public.credit_verified_ad_view(text,uuid,uuid,uuid,integer,boolean,boolean,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.credit_verified_ad_view(text,uuid,uuid,uuid,integer,boolean,boolean,text) TO service_role;

REVOKE INSERT, UPDATE ON public.withdraw_requests FROM authenticated;
