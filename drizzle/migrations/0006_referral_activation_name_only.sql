CREATE OR REPLACE FUNCTION public.activate_referral_if_eligible(p_referral_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_inviter uuid;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.referrals r JOIN public.profiles p ON p.id=r.referred_user_id
    WHERE r.id=p_referral_id AND r.watched_videos>=3 AND length(trim(p.display_name))>0
  ) THEN RETURN; END IF;

  UPDATE public.referrals r
  SET activated_at=coalesce(activated_at,now()), first_rewarded_at=now()
  FROM public.profiles p
  WHERE r.id=p_referral_id AND p.id=r.referred_user_id AND r.first_rewarded_at IS NULL
    AND r.watched_videos>=3 AND length(trim(p.display_name))>0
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