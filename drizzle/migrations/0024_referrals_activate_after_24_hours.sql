CREATE OR REPLACE FUNCTION public.activate_referral_if_eligible(p_referral_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
 UPDATE public.referrals SET activated_at = joined_at + interval '24 hours'
 WHERE id = p_referral_id AND joined_at + interval '24 hours' <= now();
END $function$;
DO $migration$
DECLARE fn text;
BEGIN
 SELECT pg_get_functiondef('public.earning_unlocked(uuid)'::regprocedure) INTO fn;
 fn := replace(fn, 'activated_at IS NOT NULL AND last_active_at', 'joined_at + interval ''24 hours'' <= now() AND last_active_at');
 EXECUTE fn;
 SELECT pg_get_functiondef('public.get_earning_overview()'::regprocedure) INTO fn;
 fn := replace(fn, 'activated_at IS NOT NULL AND last_active_at', 'joined_at + interval ''24 hours'' <= now() AND last_active_at');
 fn := replace(fn, 'r.activated_at IS NOT NULL AND r.last_active_at', 'r.joined_at + interval ''24 hours'' <= now() AND r.last_active_at');
 fn := replace(fn, '''joinedAt'',r.joined_at,', '''joinedAt'',r.joined_at,''activationAt'',r.joined_at + interval ''24 hours'',');
 EXECUTE fn;
END $migration$;
COMMENT ON COLUMN public.referrals.activated_at IS 'Legacy recorded activation timestamp; current eligibility is derived from joined_at plus 24 hours and the unchanged 15-day last_active_at rule.';