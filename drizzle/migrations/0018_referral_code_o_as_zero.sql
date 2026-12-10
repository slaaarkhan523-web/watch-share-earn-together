DROP INDEX IF EXISTS public.notifications_user_created_idx;
CREATE OR REPLACE FUNCTION public.claim_referral(p_code text, p_device_id text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_user uuid:=auth.uid(); v_inviter uuid; v_hash text; v_user_phone text; v_inviter_phone text;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF p_device_id IS NULL OR length(p_device_id)<16 OR length(p_device_id)>128 THEN RETURN 'missing_device'; END IF;
  IF EXISTS(SELECT 1 FROM public.referrals WHERE referred_user_id=v_user) THEN RETURN 'already_claimed'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=v_user AND created_at>=now()-interval '7 days') THEN RETURN 'not_eligible'; END IF;
  SELECT id INTO v_inviter FROM public.profiles WHERE referral_code=translate(upper(trim(p_code)),'O','0') LIMIT 1;
  IF v_inviter IS NULL THEN RETURN 'invalid_code'; END IF;
  IF v_inviter=v_user THEN RETURN 'self_referral'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(v_user::text,42));
  IF EXISTS(SELECT 1 FROM public.referrals WHERE referred_user_id=v_user) THEN RETURN 'already_claimed'; END IF;
  v_hash:=md5(p_device_id);
  IF EXISTS(SELECT 1 FROM public.user_devices WHERE device_hash=v_hash AND user_id<>v_user) THEN RETURN 'same_device'; END IF;
  SELECT phone INTO v_user_phone FROM auth.users WHERE id=v_user;
  SELECT phone INTO v_inviter_phone FROM auth.users WHERE id=v_inviter;
  IF nullif(v_user_phone,'') IS NOT NULL AND v_user_phone=v_inviter_phone THEN RETURN 'same_phone'; END IF;
  INSERT INTO public.user_devices(device_hash,user_id) VALUES(v_hash,v_user) ON CONFLICT(device_hash,user_id) DO UPDATE SET last_seen_at=now();
  INSERT INTO public.referrals(inviter_id,referred_user_id) VALUES(v_inviter,v_user);
  UPDATE public.profiles SET referred_by=v_inviter,last_active_at=now() WHERE id=v_user;
  RETURN 'claimed';
END $$;