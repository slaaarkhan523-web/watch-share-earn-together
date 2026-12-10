CREATE OR REPLACE FUNCTION public.award_engagement_coins(p_action text,p_video_id uuid) RETURNS integer LANGUAGE sql SET search_path=public AS $$ SELECT 0; $$;
REVOKE ALL ON FUNCTION public.award_engagement_coins(text,uuid) FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION public.award_engagement_coins(text,uuid) TO service_role;
COMMENT ON FUNCTION public.award_engagement_coins(text,uuid) IS 'DEPRECATED: only daily streak claims and verified completed rewarded ads award coins';
COMMENT ON TABLE public.coin_reward_claims IS 'DEPRECATED: engagement coin bonuses removed; existing records retained';
CREATE OR REPLACE FUNCTION public.activate_referral_if_eligible(p_referral_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 UPDATE public.referrals r SET activated_at=coalesce(r.activated_at,now()) FROM public.profiles p WHERE r.id=p_referral_id AND p.id=r.referred_user_id AND r.watched_videos>=3 AND length(trim(p.display_name))>0;
END $$;
