-- ============================================================================
-- 0007 — Creator monetization core (Stage 0 + Stage 1)
-- Additive only: no existing table, column, policy or function is dropped.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- STAGE 0: counters become server-owned
-- ---------------------------------------------------------------------------

-- Public/original classification used by the eligible-view and original-video
-- requirements. Defaults keep every existing video qualifying as public+original.
ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'public',
  ADD COLUMN IF NOT EXISTS is_original boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS repost_of uuid REFERENCES public.videos(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS eligible_views_count integer NOT NULL DEFAULT 0;

-- Per-view log: the only source of "eligible video views".
CREATE TABLE IF NOT EXISTS public.video_view_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id uuid NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  creator_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  viewer_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  viewer_key text NOT NULL,
  view_date date NOT NULL DEFAULT ((now() AT TIME ZONE 'utc')::date),
  created_at timestamptz NOT NULL DEFAULT now(),
  is_eligible boolean NOT NULL DEFAULT true,
  reason text,
  CONSTRAINT video_view_events_viewer_key_len CHECK (length(viewer_key) BETWEEN 8 AND 128)
);

CREATE UNIQUE INDEX IF NOT EXISTS video_view_events_daily_unique
  ON public.video_view_events (video_id, viewer_key, view_date);
CREATE INDEX IF NOT EXISTS video_view_events_creator_date_idx
  ON public.video_view_events (creator_id, view_date DESC) WHERE is_eligible;

ALTER TABLE public.video_view_events ENABLE ROW LEVEL SECURITY;
-- Creators may read their own eligible view events; nobody writes from a client.
DROP POLICY IF EXISTS "Creators read own view events" ON public.video_view_events;
CREATE POLICY "Creators read own view events"
  ON public.video_view_events FOR SELECT TO authenticated
  USING (creator_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));

-- Block client writes to engagement counters. SECURITY DEFINER RPCs run as the
-- owner (postgres) and therefore still pass.
CREATE OR REPLACE FUNCTION public.guard_video_counters() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user IN ('postgres', 'service_role', 'supabase_admin') THEN RETURN NEW; END IF;
  IF coalesce(public.has_role((SELECT auth.uid()), 'admin'), false) THEN RETURN NEW; END IF;
  IF (to_jsonb(NEW) -> 'views_count') IS DISTINCT FROM (to_jsonb(OLD) -> 'views_count')
     OR (to_jsonb(NEW) -> 'likes_count') IS DISTINCT FROM (to_jsonb(OLD) -> 'likes_count')
     OR (to_jsonb(NEW) -> 'eligible_views_count') IS DISTINCT FROM (to_jsonb(OLD) -> 'eligible_views_count') THEN
    RAISE EXCEPTION 'View and like counters are managed by the server';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS guard_video_counters ON public.videos;
CREATE TRIGGER guard_video_counters
  BEFORE UPDATE ON public.videos
  FOR EACH ROW EXECUTE FUNCTION public.guard_video_counters();

-- The single server-side entry point for recording a view.
CREATE OR REPLACE FUNCTION public.record_video_view(p_video_id uuid, p_viewer_key text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_creator uuid;
  v_public boolean;
  v_uid uuid := auth.uid();
  v_banned boolean := false;
  v_eligible boolean := true;
  v_reason text := NULL;
  v_inserted boolean := false;
BEGIN
  IF p_viewer_key IS NULL OR length(trim(p_viewer_key)) < 8 THEN
    RETURN jsonb_build_object('counted', false, 'reason', 'invalid_viewer_key');
  END IF;

  SELECT user_id, (visibility = 'public') INTO v_creator, v_public
  FROM public.videos WHERE id = p_video_id AND NOT is_removed;

  IF v_creator IS NULL THEN
    RETURN jsonb_build_object('counted', false, 'reason', 'video_unavailable');
  END IF;

  IF v_uid IS NOT NULL THEN
    IF v_uid = v_creator THEN
      v_eligible := false; v_reason := 'self_view';
    ELSE
      SELECT is_banned INTO v_banned FROM public.profiles WHERE id = v_uid;
      IF coalesce(v_banned, false) THEN
        v_eligible := false; v_reason := 'banned_viewer';
      END IF;
    END IF;
  END IF;

  IF v_eligible AND NOT coalesce(v_public, true) THEN
    v_eligible := false; v_reason := 'not_public';
  END IF;

  INSERT INTO public.video_view_events (video_id, creator_id, viewer_id, viewer_key, is_eligible, reason)
  VALUES (p_video_id, v_creator, v_uid, left(trim(p_viewer_key), 128), v_eligible, v_reason)
  ON CONFLICT (video_id, viewer_key, view_date) DO NOTHING;
  v_inserted := FOUND;

  IF v_inserted THEN
    UPDATE public.videos
      SET views_count = views_count + 1,
          eligible_views_count = eligible_views_count + CASE WHEN v_eligible THEN 1 ELSE 0 END
      WHERE id = p_video_id;
    IF v_eligible THEN
      UPDATE public.profiles SET total_views = coalesce(total_views, 0) + 1 WHERE id = v_creator;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'counted', v_inserted AND v_eligible,
    'reason', coalesce(v_reason, CASE WHEN v_inserted THEN NULL ELSE 'duplicate_view' END)
  );
END $$;

REVOKE ALL ON FUNCTION public.record_video_view(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_video_view(uuid, text) TO anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- STAGE 1: configurable requirements, payout settings, audit log
-- ---------------------------------------------------------------------------

-- Versioned requirement sets. The ACTIVE set is the newest row whose
-- effective_from is in the past, so a future change is a new row and nothing
-- already in force is ever mutated.
CREATE TABLE IF NOT EXISTS public.monetization_requirements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version integer NOT NULL UNIQUE,
  effective_from timestamptz NOT NULL DEFAULT now(),
  min_followers integer NOT NULL,
  min_eligible_views integer NOT NULL,
  views_period_days integer NOT NULL DEFAULT 30,
  min_likes integer NOT NULL,
  min_active_referrals integer NOT NULL,
  referral_inactivity_days integer NOT NULL DEFAULT 15,
  min_account_age_days integer NOT NULL DEFAULT 180,
  min_original_public_videos integer NOT NULL DEFAULT 3,
  applications_enabled boolean NOT NULL DEFAULT true,
  review_mode text NOT NULL DEFAULT 'manual',
  reapply_after_days integer NOT NULL DEFAULT 30,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT monetization_requirements_values_check CHECK (
    min_followers >= 0 AND min_eligible_views >= 0 AND min_likes >= 0
    AND min_active_referrals >= 0 AND min_original_public_videos >= 0
    AND views_period_days BETWEEN 0 AND 3650
    AND referral_inactivity_days BETWEEN 1 AND 365
    AND min_account_age_days BETWEEN 0 AND 3650
    AND reapply_after_days BETWEEN 0 AND 3650
    AND review_mode IN ('manual', 'auto_approve')
  )
);

CREATE INDEX IF NOT EXISTS monetization_requirements_effective_idx
  ON public.monetization_requirements (effective_from DESC, version DESC);

ALTER TABLE public.monetization_requirements ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Requirement sets readable by signed-in users" ON public.monetization_requirements;
CREATE POLICY "Requirement sets readable by signed-in users"
  ON public.monetization_requirements FOR SELECT TO authenticated USING (true);
-- No INSERT/UPDATE/DELETE policy: writes happen only through save_monetization_requirements().

-- Initial requirement set (v1) exactly as specified.
INSERT INTO public.monetization_requirements
  (version, effective_from, min_followers, min_eligible_views, views_period_days, min_likes,
   min_active_referrals, referral_inactivity_days, min_account_age_days, min_original_public_videos,
   applications_enabled, review_mode, reapply_after_days)
VALUES (1, now(), 300, 10000, 30, 2000, 4, 15, 180, 3, true, 'manual', 30)
ON CONFLICT (version) DO NOTHING;

-- Revenue share / provider settings, deliberately separate from eligibility.
CREATE TABLE IF NOT EXISTS public.monetization_payout_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  revenue_share_percent numeric(5, 2) NOT NULL DEFAULT 50,
  provider text NOT NULL DEFAULT 'none',
  earnings_enabled boolean NOT NULL DEFAULT false,
  min_payout_usd numeric(10, 2) NOT NULL DEFAULT 10,
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT monetization_payout_share_check CHECK (revenue_share_percent BETWEEN 0 AND 100),
  CONSTRAINT monetization_payout_min_check CHECK (min_payout_usd >= 0)
);

INSERT INTO public.monetization_payout_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.monetization_payout_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Payout settings readable by signed-in users" ON public.monetization_payout_settings;
CREATE POLICY "Payout settings readable by signed-in users"
  ON public.monetization_payout_settings FOR SELECT TO authenticated USING (true);

-- Append-only audit trail.
CREATE TABLE IF NOT EXISTS public.monetization_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  actor_email text,
  action text NOT NULL,
  entity text NOT NULL,
  previous jsonb,
  next jsonb,
  changed_fields jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS monetization_audit_log_created_idx
  ON public.monetization_audit_log (created_at DESC);

ALTER TABLE public.monetization_audit_log ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Authorized admins read monetization audit" ON public.monetization_audit_log;
CREATE POLICY "Authorized admins read monetization audit"
  ON public.monetization_audit_log FOR SELECT TO authenticated
  USING (
    (SELECT public.has_role((SELECT auth.uid()), 'admin'))
    OR EXISTS (
      SELECT 1 FROM public.admin_permissions p
      WHERE p.user_id = (SELECT auth.uid()) AND p.manage_monetization
    )
  );
-- No UPDATE/DELETE policy and no client INSERT: the log is immutable from clients.

-- Explicit grant that lets the main admin delegate monetization editing.
ALTER TABLE public.admin_permissions
  ADD COLUMN IF NOT EXISTS manage_monetization boolean NOT NULL DEFAULT false;

-- ---------------------------------------------------------------------------
-- Authorization helper: who may change monetization settings?
-- Main admin (user_roles 'admin') always; sub-admins only with the grant.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.can_manage_monetization()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(public.has_role(auth.uid(), 'admin'), false)
      OR EXISTS (
        SELECT 1 FROM public.admin_permissions p
        WHERE p.user_id = auth.uid() AND p.manage_monetization
      );
$$;
REVOKE ALL ON FUNCTION public.can_manage_monetization() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_manage_monetization() TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Read: active set (creators) + admin settings bundle
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.monetization_active_requirements()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT to_jsonb(r) FROM public.monetization_requirements r
  WHERE r.effective_from <= now()
  ORDER BY r.effective_from DESC, r.version DESC
  LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.monetization_active_requirements() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.monetization_active_requirements() TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_monetization_admin_settings()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_active jsonb; v_scheduled jsonb; v_payout jsonb; v_can_edit boolean;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF NOT (public.can_manage_monetization() OR public.has_role(auth.uid(), 'admin')) THEN
    RAISE EXCEPTION 'Admin access required';
  END IF;

  v_active := public.monetization_active_requirements();
  SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.effective_from ASC), '[]'::jsonb) INTO v_scheduled
  FROM public.monetization_requirements r WHERE r.effective_from > now();
  SELECT to_jsonb(s) INTO v_payout FROM public.monetization_payout_settings s WHERE s.id = 1;
  v_can_edit := public.can_manage_monetization();

  RETURN jsonb_build_object(
    'active', v_active,
    'scheduled', v_scheduled,
    'payout', v_payout,
    'can_edit', v_can_edit,
    'is_super_admin', coalesce(public.has_role(auth.uid(), 'admin'), false)
  );
END $$;
REVOKE ALL ON FUNCTION public.get_monetization_admin_settings() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_monetization_admin_settings() TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Write: save a new requirement version (optionally effective in the future)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.save_monetization_requirements(
  p_payload jsonb,
  p_effective_from timestamptz DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_prev jsonb;
  v_new public.monetization_requirements;
  v_version integer;
  v_effective timestamptz := coalesce(p_effective_from, now());
  v_changed jsonb;
  v_email text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF NOT public.can_manage_monetization() THEN RAISE EXCEPTION 'Only authorized super admins can change monetization requirements'; END IF;

  IF v_effective < now() - interval '1 minute' THEN RAISE EXCEPTION 'Effective date cannot be in the past'; END IF;

  v_prev := public.monetization_active_requirements();

  SELECT coalesce(max(version), 0) + 1 INTO v_version FROM public.monetization_requirements;

  INSERT INTO public.monetization_requirements (
    version, effective_from, min_followers, min_eligible_views, views_period_days, min_likes,
    min_active_referrals, referral_inactivity_days, min_account_age_days, min_original_public_videos,
    applications_enabled, review_mode, reapply_after_days, created_by
  ) VALUES (
    v_version, v_effective,
    (p_payload ->> 'min_followers')::int,
    (p_payload ->> 'min_eligible_views')::int,
    (p_payload ->> 'views_period_days')::int,
    (p_payload ->> 'min_likes')::int,
    (p_payload ->> 'min_active_referrals')::int,
    (p_payload ->> 'referral_inactivity_days')::int,
    (p_payload ->> 'min_account_age_days')::int,
    (p_payload ->> 'min_original_public_videos')::int,
    coalesce((p_payload ->> 'applications_enabled')::boolean, true),
    coalesce(p_payload ->> 'review_mode', 'manual'),
    coalesce((p_payload ->> 'reapply_after_days')::int, 30),
    auth.uid()
  ) RETURNING * INTO v_new;

  SELECT jsonb_agg(key) INTO v_changed
  FROM jsonb_each(to_jsonb(v_new)) AS e(key, value)
  WHERE key IN ('min_followers','min_eligible_views','views_period_days','min_likes','min_active_referrals',
                'referral_inactivity_days','min_account_age_days','min_original_public_videos',
                'applications_enabled','review_mode','reapply_after_days')
    AND (v_prev IS NULL OR (v_prev -> key) IS DISTINCT FROM (to_jsonb(v_new) -> key));

  SELECT email INTO v_email FROM auth.users WHERE id = auth.uid();

  INSERT INTO public.monetization_audit_log (actor_id, actor_email, action, entity, previous, next, changed_fields)
  VALUES (auth.uid(), v_email, 'requirements_saved', 'monetization_requirements', v_prev, to_jsonb(v_new), coalesce(v_changed, '[]'::jsonb));

  RETURN jsonb_build_object('version', v_new.version, 'effective_from', v_new.effective_from, 'changed_fields', coalesce(v_changed, '[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.save_monetization_requirements(jsonb, timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_monetization_requirements(jsonb, timestamptz) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Write: revenue share / provider settings (super admin only)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.save_monetization_payout_settings(
  p_share_percent numeric,
  p_provider text,
  p_min_payout_usd numeric,
  p_earnings_enabled boolean
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_prev jsonb; v_new jsonb; v_email text; v_changed jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF NOT coalesce(public.has_role(auth.uid(), 'admin'), false) THEN
    RAISE EXCEPTION 'Only the super admin can change revenue settings';
  END IF;
  IF p_share_percent < 0 OR p_share_percent > 100 THEN RAISE EXCEPTION 'Revenue share must be between 0 and 100'; END IF;
  IF p_min_payout_usd < 0 THEN RAISE EXCEPTION 'Minimum payout cannot be negative'; END IF;

  SELECT to_jsonb(s) INTO v_prev FROM public.monetization_payout_settings s WHERE s.id = 1;

  UPDATE public.monetization_payout_settings
    SET revenue_share_percent = p_share_percent,
        provider = coalesce(nullif(trim(p_provider), ''), 'none'),
        min_payout_usd = p_min_payout_usd,
        earnings_enabled = p_earnings_enabled,
        updated_by = auth.uid(),
        updated_at = now()
    WHERE id = 1
    RETURNING to_jsonb(monetization_payout_settings.*) INTO v_new;

  SELECT jsonb_agg(key) INTO v_changed
  FROM jsonb_each(v_new) AS e(key, value)
  WHERE key IN ('revenue_share_percent','provider','min_payout_usd','earnings_enabled')
    AND (v_prev -> key) IS DISTINCT FROM (v_new -> key);

  SELECT email INTO v_email FROM auth.users WHERE id = auth.uid();

  INSERT INTO public.monetization_audit_log (actor_id, actor_email, action, entity, previous, next, changed_fields)
  VALUES (auth.uid(), v_email, 'payout_settings_saved', 'monetization_payout_settings', v_prev, v_new, coalesce(v_changed, '[]'::jsonb));

  RETURN v_new;
END $$;
REVOKE ALL ON FUNCTION public.save_monetization_payout_settings(numeric, text, numeric, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_monetization_payout_settings(numeric, text, numeric, boolean) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Read: audit log (authorized admins only)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.list_monetization_audit(p_limit integer DEFAULT 50)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_rows jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF NOT (public.can_manage_monetization() OR public.has_role(auth.uid(), 'admin')) THEN
    RAISE EXCEPTION 'Admin access required';
  END IF;
  SELECT coalesce(jsonb_agg(to_jsonb(a) ORDER BY a.created_at DESC), '[]'::jsonb) INTO v_rows
  FROM (
    SELECT * FROM public.monetization_audit_log
    ORDER BY created_at DESC
    LIMIT greatest(1, least(coalesce(p_limit, 50), 200))
  ) a;
  RETURN v_rows;
END $$;
REVOKE ALL ON FUNCTION public.list_monetization_audit(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_monetization_audit(integer) TO authenticated, service_role;
