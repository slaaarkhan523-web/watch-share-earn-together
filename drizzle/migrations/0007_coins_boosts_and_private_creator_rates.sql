CREATE TABLE public.boosts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 video_id uuid REFERENCES public.videos(id) ON DELETE CASCADE, kind text NOT NULL, hours integer NOT NULL, coins_spent integer NOT NULL,
 starts_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL, cancelled_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX boosts_user_kind_expiry_idx ON public.boosts(user_id,kind,expires_at DESC);
CREATE INDEX boosts_video_expiry_idx ON public.boosts(video_id,expires_at DESC);
GRANT SELECT ON public.boosts TO authenticated; GRANT ALL ON public.boosts TO service_role;
ALTER TABLE public.boosts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read boost history" ON public.boosts FOR SELECT TO authenticated USING (user_id=(select auth.uid()));
CREATE TABLE public.earning_rate_settings (id integer PRIMARY KEY DEFAULT 1, creator_rate_usd numeric NOT NULL DEFAULT 0.0005);
INSERT INTO public.earning_rate_settings(id,creator_rate_usd) VALUES(1,0.0005);
GRANT SELECT,UPDATE ON public.earning_rate_settings TO authenticated; GRANT ALL ON public.earning_rate_settings TO service_role;
ALTER TABLE public.earning_rate_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Main admins read rates" ON public.earning_rate_settings FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY "Main admins update rates" ON public.earning_rate_settings FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'admin'))) WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE TABLE public.user_earning_rates (user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE, creator_rate_usd numeric NOT NULL);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.user_earning_rates TO authenticated; GRANT ALL ON public.user_earning_rates TO service_role;
ALTER TABLE public.user_earning_rates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Main admins manage user rates" ON public.user_earning_rates FOR ALL TO authenticated USING ((select public.has_role((select auth.uid()),'admin'))) WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE OR REPLACE FUNCTION public.validate_creator_rate() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN IF NEW.creator_rate_usd IS NULL OR NEW.creator_rate_usd<0 OR NEW.creator_rate_usd>1 OR NEW.creator_rate_usd='NaN'::numeric THEN RAISE EXCEPTION 'Enter a rate between $0 and $1'; END IF; RETURN NEW; END $$;
CREATE TRIGGER validate_global_creator_rate BEFORE INSERT OR UPDATE ON public.earning_rate_settings FOR EACH ROW EXECUTE FUNCTION public.validate_creator_rate();
CREATE TRIGGER validate_user_creator_rate BEFORE INSERT OR UPDATE ON public.user_earning_rates FOR EACH ROW EXECUTE FUNCTION public.validate_creator_rate();
CREATE TABLE public.coin_reward_claims (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, action text NOT NULL, video_id uuid NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,reward_date date NOT NULL DEFAULT (now() AT TIME ZONE 'UTC')::date,coins integer NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(user_id,action,video_id,reward_date));
CREATE INDEX coin_reward_claims_user_date_idx ON public.coin_reward_claims(user_id,reward_date); CREATE INDEX coin_reward_claims_video_idx ON public.coin_reward_claims(video_id);
GRANT SELECT ON public.coin_reward_claims TO authenticated; GRANT ALL ON public.coin_reward_claims TO service_role;
ALTER TABLE public.coin_reward_claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read coin reward claims" ON public.coin_reward_claims FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE OR REPLACE FUNCTION public.buy_boost(p_kind text,p_hours integer,p_video_id uuid DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE u uuid:=auth.uid(); cost integer; b uuid; BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Sign in to boost'; END IF;
 cost:=CASE p_hours WHEN 1 THEN 250 WHEN 3 THEN 500 WHEN 6 THEN 800 WHEN 12 THEN 1200 WHEN 24 THEN 1500 ELSE NULL END;
 IF cost IS NULL OR p_kind NOT IN ('profile','post') THEN RAISE EXCEPTION 'Choose a valid boost package'; END IF;
 PERFORM 1 FROM public.profiles WHERE id=u AND NOT is_banned FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Profile unavailable'; END IF;
 IF p_kind='post' AND (p_video_id IS NULL OR NOT EXISTS(SELECT 1 FROM public.videos WHERE id=p_video_id AND user_id=u AND NOT is_removed)) THEN RAISE EXCEPTION 'You can only boost your own available videos'; END IF;
 IF p_kind='profile' AND p_video_id IS NOT NULL THEN RAISE EXCEPTION 'Profile boosts cannot target a post'; END IF;
 IF EXISTS(SELECT 1 FROM public.boosts WHERE user_id=u AND kind=p_kind AND cancelled_at IS NULL AND expires_at>now()) THEN RAISE EXCEPTION 'Cancel or wait for your current boost to finish first'; END IF;
 UPDATE public.profiles SET coins_balance=coins_balance-cost WHERE id=u AND coins_balance>=cost; IF NOT FOUND THEN RAISE EXCEPTION 'Not Enough Coins - Watch Ad or Claim Streak'; END IF;
 INSERT INTO public.boosts(user_id,video_id,kind,hours,coins_spent,expires_at) VALUES(u,p_video_id,p_kind,p_hours,cost,now()+make_interval(hours=>p_hours)) RETURNING id INTO b;
 INSERT INTO public.coin_transactions(user_id,amount,type,description) VALUES(u,-cost,'boost_purchase',initcap(p_kind)||' boost: '||p_hours||' hours'); RETURN b;
END $$;
CREATE OR REPLACE FUNCTION public.cancel_boost(p_id uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
 UPDATE public.boosts SET cancelled_at=now() WHERE id=p_id AND user_id=auth.uid() AND cancelled_at IS NULL AND expires_at>now(); IF NOT FOUND THEN RAISE EXCEPTION 'No active boost found'; END IF; RETURN true; END $$;
CREATE OR REPLACE FUNCTION public.claim_daily_streak() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE u uuid:=auth.uid(); p public.profiles%rowtype; today date:=(now() AT TIME ZONE 'UTC')::date; d integer; c integer; BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Sign in to claim your streak'; END IF;
 SELECT * INTO p FROM public.profiles WHERE id=u AND NOT is_banned FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Profile unavailable'; END IF;
 IF p.last_checkin_date=today THEN RETURN jsonb_build_object('ok',false,'coins',0,'message','Already claimed today!'); END IF;
 d:=CASE WHEN p.last_checkin_date=today-1 THEN p.checkin_streak+1 ELSE 1 END;
 c:=CASE d WHEN 1 THEN 50 WHEN 2 THEN 100 WHEN 3 THEN 150 WHEN 4 THEN 200 WHEN 5 THEN 300 WHEN 6 THEN 400 ELSE 500 END;
 UPDATE public.profiles SET coins_balance=coins_balance+c,total_earned_coins=total_earned_coins+c,checkin_streak=d,last_checkin_date=today WHERE id=u;
 INSERT INTO public.coin_transactions(user_id,amount,type,description) VALUES(u,c,'daily_checkin','Daily streak Day '||d||' (+'||c||' Coins)');
 RETURN jsonb_build_object('ok',true,'coins',c,'message','Claimed +'||c||' Coins!'); END $$;
CREATE OR REPLACE FUNCTION public.award_engagement_coins(p_action text,p_video_id uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE u uuid:=auth.uid(); today date:=(now() AT TIME ZONE 'UTC')::date; n integer; c integer; author uuid; BEGIN
 IF u IS NULL OR p_video_id IS NULL THEN RETURN 0; END IF;
 PERFORM 1 FROM public.profiles WHERE id=u AND NOT is_banned FOR UPDATE; IF NOT FOUND THEN RETURN 0; END IF;
 SELECT user_id INTO author FROM public.videos WHERE id=p_video_id AND NOT is_removed; IF NOT FOUND THEN RETURN 0; END IF;
 IF EXISTS(SELECT 1 FROM public.coin_reward_claims WHERE user_id=u AND action=p_action AND video_id=p_video_id AND reward_date=today) THEN RETURN 0; END IF;
 IF p_action='upload' THEN IF author<>u OR EXISTS(SELECT 1 FROM public.coin_reward_claims WHERE user_id=u AND action='upload' AND video_id=p_video_id) THEN RETURN 0; END IF; c:=20;
 ELSE IF author=u THEN RETURN 0; END IF;
 IF p_action='watch' THEN
 SELECT coalesce(sum(coins),0),count(*) INTO c,n FROM public.coin_reward_claims WHERE user_id=u AND action='watch' AND reward_date=today;
 IF c>=500 THEN RETURN 0; END IF; c:=least(500-c,CASE WHEN n=9 THEN 25 ELSE 5 END);
 ELSIF p_action='like' THEN
 IF NOT EXISTS(SELECT 1 FROM public.video_likes WHERE video_id=p_video_id AND user_id=u) THEN RETURN 0; END IF;
 SELECT count(*) INTO n FROM public.coin_reward_claims WHERE user_id=u AND action='like' AND reward_date=today; IF n>=20 THEN RETURN 0; END IF; c:=2;
 ELSIF p_action='comment' THEN
 IF NOT EXISTS(SELECT 1 FROM public.video_comments WHERE video_id=p_video_id AND user_id=u) THEN RETURN 0; END IF;
 SELECT count(*) INTO n FROM public.coin_reward_claims WHERE user_id=u AND action='comment' AND reward_date=today; IF n>=10 THEN RETURN 0; END IF; c:=3;
 ELSIF p_action='share' THEN c:=10; ELSE RETURN 0; END IF; END IF;
 INSERT INTO public.coin_reward_claims(user_id,action,video_id,coins,reward_date) VALUES(u,p_action,p_video_id,c,today);
 UPDATE public.profiles SET coins_balance=coins_balance+c,total_earned_coins=total_earned_coins+c WHERE id=u;
 INSERT INTO public.coin_transactions(user_id,amount,type,description) VALUES(u,c,p_action,'Video '||p_action||' (+'||c||' in-app Coins)'); RETURN c; END $$;
CREATE OR REPLACE FUNCTION public.credit_verified_ad_reward(p_user_id uuid,p_transaction_id text) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE n integer; BEGIN
 IF p_transaction_id IS NULL OR length(trim(p_transaction_id))<1 THEN RAISE EXCEPTION 'Invalid transaction'; END IF;
 PERFORM 1 FROM public.profiles WHERE id=p_user_id AND NOT is_banned FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Profile missing'; END IF;
 IF EXISTS(SELECT 1 FROM public.vip_memberships WHERE user_id=p_user_id AND active) THEN RETURN 0; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.app_settings WHERE id=1 AND ads_enabled AND rewarded_enabled) THEN RETURN 0; END IF;
 IF EXISTS(SELECT 1 FROM public.verified_ad_rewards WHERE transaction_id=trim(p_transaction_id)) THEN RETURN 0; END IF;
 SELECT count(*) INTO n FROM public.verified_ad_rewards WHERE user_id=p_user_id AND reward_date=(now() AT TIME ZONE 'UTC')::date; IF n>=10 THEN RETURN 0; END IF;
 INSERT INTO public.verified_ad_rewards(transaction_id,user_id,coins) VALUES(trim(p_transaction_id),p_user_id,50);
 UPDATE public.profiles SET coins_balance=coins_balance+50,total_earned_coins=total_earned_coins+50 WHERE id=p_user_id;
 INSERT INTO public.coin_transactions(user_id,amount,type,description) VALUES(p_user_id,50,'rewarded_ad','Verified complete ad (+50 Coins)'); RETURN 50; END $$;
CREATE OR REPLACE FUNCTION public.guard_coin_fields() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF current_user NOT IN ('postgres','service_role') THEN
 IF TG_OP='INSERT' THEN IF NEW.coins_balance<>0 OR NEW.total_earned_coins<>0 OR NEW.checkin_streak<>0 OR NEW.last_checkin_date IS NOT NULL THEN RAISE EXCEPTION 'Coin rewards require server verification'; END IF;
 ELSE IF NEW.coins_balance IS DISTINCT FROM OLD.coins_balance OR NEW.total_earned_coins IS DISTINCT FROM OLD.total_earned_coins OR NEW.checkin_streak IS DISTINCT FROM OLD.checkin_streak OR NEW.last_checkin_date IS DISTINCT FROM OLD.last_checkin_date THEN RAISE EXCEPTION 'Coin rewards require server verification'; END IF; END IF;
 END IF; RETURN NEW; END $$;
CREATE TRIGGER protect_coin_fields BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.guard_coin_fields();
REVOKE INSERT ON public.coin_transactions FROM authenticated;
CREATE OR REPLACE FUNCTION public.enforce_withdraw_minimum() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF TG_OP='INSERT' OR NEW.usd_amount IS DISTINCT FROM OLD.usd_amount OR NEW.coins_amount IS DISTINCT FROM OLD.coins_amount THEN
 IF NEW.usd_amount IS NULL OR NEW.usd_amount<2 OR NEW.usd_amount='NaN'::numeric OR NEW.coins_amount<>0 THEN RAISE EXCEPTION 'Coins cannot be withdrawn or converted. Minimum cash withdrawal is $2'; END IF;
 NEW.pkr_amount:=round(NEW.usd_amount*275,2); END IF; RETURN NEW; END $$;
COMMENT ON COLUMN public.app_settings.coins_per_1000_pkr IS 'DEPRECATED: coins are in-app only and never convert to cash';
COMMENT ON COLUMN public.app_settings.minimum_withdraw_coins IS 'DEPRECATED: cash withdrawals use a $2 minimum';
REVOKE SELECT ON public.ad_revenue_events FROM authenticated;
CREATE OR REPLACE FUNCTION public.get_post_earnings() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('videoId',v.id,'earnedUsd',coalesce(e.earned,0))),'[]'::jsonb) FROM public.videos v LEFT JOIN (SELECT video_id,sum(creator_revenue_usd) AS earned FROM public.ad_revenue_events WHERE creator_id=auth.uid() GROUP BY video_id)e ON e.video_id=v.id WHERE v.user_id=auth.uid()); END $$;
CREATE OR REPLACE VIEW public.profiles_public AS SELECT id,username,display_name,avatar_url,bio,followers_count,following_count,total_views,total_likes,is_creator_unlocked,is_verified,total_earned_coins,created_at,(SELECT max(b.expires_at) FROM public.boosts b WHERE b.user_id=profiles.id AND b.kind='profile' AND b.cancelled_at IS NULL AND b.expires_at>now()) AS boost_expires_at FROM public.profiles WHERE is_banned=false;
GRANT SELECT ON public.profiles_public TO anon,authenticated;
CREATE VIEW public.discovery_videos AS SELECT v.id,v.user_id,v.title,v.description,v.hashtags,v.category,v.music_name,v.video_url,v.storage_path,v.views_count,v.likes_count,v.comments_count,v.shares_count,v.saves_count,v.created_at,(SELECT max(b.expires_at) FROM public.boosts b WHERE b.video_id=v.id AND b.kind='post' AND b.cancelled_at IS NULL AND b.expires_at>now()) AS boost_expires_at FROM public.videos v JOIN public.profiles p ON p.id=v.user_id WHERE v.is_removed=false AND v.moderation_status='approved' AND p.is_banned=false;
GRANT SELECT ON public.discovery_videos TO anon,authenticated;
REVOKE ALL ON FUNCTION public.buy_boost(text,integer,uuid),public.cancel_boost(uuid),public.claim_daily_streak(),public.award_engagement_coins(text,uuid),public.get_post_earnings() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.buy_boost(text,integer,uuid),public.cancel_boost(uuid),public.claim_daily_streak(),public.award_engagement_coins(text,uuid),public.get_post_earnings() TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.credit_verified_ad_reward(uuid,text) FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION public.credit_verified_ad_reward(uuid,text) TO service_role;
