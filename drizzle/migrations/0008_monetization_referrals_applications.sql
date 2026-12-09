-- 0008_monetization_referrals_applications.sql
-- Stage 2/3/5/6 of the Sidoo monetization system.
--
-- Additive only: no existing table, column, policy or feature is dropped or
-- rewritten. Everything a creator sees is computed by the server from real
-- activity rows; nothing is simulated and nothing is written by a browser.

-- ---------------------------------------------------------------------------
-- 1. Referral activity periods
--    Every referral is measured in fixed activity periods (default 15 days,
--    configurable). Inside a period the referred user must (a) open the app and
--    (b) publish a new original public video. Both are recorded per period so a
--    referral can fall inactive and become active again later.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.referral_activity_periods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_id uuid NOT NULL REFERENCES public.referrals(id) ON DELETE CASCADE,
  inviter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  referred_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  period_index integer NOT NULL CHECK (period_index >= 0),
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  opened_app_at timestamptz,
  published_video_id uuid REFERENCES public.videos(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'inactive')),
  evaluated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT referral_activity_periods_range_check CHECK (period_end > period_start),
  UNIQUE (referral_id, period_index)
);

CREATE INDEX IF NOT EXISTS referral_activity_periods_inviter_idx
  ON public.referral_activity_periods (inviter_id, period_index DESC);
CREATE INDEX IF NOT EXISTS referral_activity_periods_referred_idx
  ON public.referral_activity_periods (referred_user_id, period_index DESC);

ALTER TABLE public.referral_activity_periods ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Inviters read own referral activity" ON public.referral_activity_periods;
CREATE POLICY "Inviters read own referral activity"
  ON public.referral_activity_periods FOR SELECT TO authenticated
  USING (
    inviter_id = (SELECT auth.uid())
    OR (SELECT public.has_role((SELECT auth.uid()), 'admin'))
  );
-- No INSERT/UPDATE/DELETE policy: only the SECURITY DEFINER functions below write.

-- ---------------------------------------------------------------------------
-- 2. Monetization applications
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.monetization_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'withdrawn')),
  requirements_version integer NOT NULL,
  requirements_snapshot jsonb NOT NULL,
  metrics_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  rejection_reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS monetization_applications_one_open
  ON public.monetization_applications (user_id) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS monetization_applications_user_idx
  ON public.monetization_applications (user_id, submitted_at DESC);
CREATE INDEX IF NOT EXISTS monetization_applications_status_idx
  ON public.monetization_applications (status, submitted_at DESC);

ALTER TABLE public.monetization_applications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Creators read own monetization applications" ON public.monetization_applications;
CREATE POLICY "Creators read own monetization applications"
  ON public.monetization_applications FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR (SELECT public.has_role((SELECT auth.uid()), 'admin'))
  );

-- ---------------------------------------------------------------------------
-- 3. Verified advertising revenue ledger
--    Rows are written only by a server-side integration with a real advertising
--    provider (service role). No creator-facing path can insert earnings, and a
--    row only exists once a provider actually reported revenue.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.monetization_revenue_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  external_id text NOT NULL,
  creator_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_date date NOT NULL,
  eligible_views bigint NOT NULL DEFAULT 0 CHECK (eligible_views >= 0),
  gross_revenue_usd numeric(14, 4) NOT NULL CHECK (gross_revenue_usd >= 0),
  creator_share_percent numeric(5, 2) NOT NULL CHECK (creator_share_percent BETWEEN 0 AND 100),
  creator_earnings_usd numeric(14, 4) NOT NULL CHECK (creator_earnings_usd >= 0),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'paid', 'void')),
  verified_at timestamptz NOT NULL DEFAULT now(),
  verified_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  payout_reference text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, external_id)
);

CREATE INDEX IF NOT EXISTS monetization_revenue_events_creator_idx
  ON public.monetization_revenue_events (creator_id, event_date DESC);

ALTER TABLE public.monetization_revenue_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Creators read own verified revenue" ON public.monetization_revenue_events;
CREATE POLICY "Creators read own verified revenue"
  ON public.monetization_revenue_events FOR SELECT TO authenticated
  USING (
    creator_id = (SELECT auth.uid())
    OR (SELECT public.has_role((SELECT auth.uid()), 'admin'))
  );

-- ---------------------------------------------------------------------------
-- 4. Helpers
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.monetization_referral_period_days()
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT greatest(
    coalesce((public.monetization_active_requirements() ->> 'referral_inactivity_days')::int, 15),
    1
  );
$$;
REVOKE ALL ON FUNCTION public.monetization_referral_period_days() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.monetization_referral_period_days() TO authenticated, service_role;

-- The latest decided (non-pending) status of every referral of an inviter.
CREATE OR REPLACE FUNCTION public.referral_status_summary(p_inviter uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH latest AS (
    SELECT r.id AS referral_id,
           (SELECT p.status
              FROM public.referral_activity_periods p
             WHERE p.referral_id = r.id AND p.status <> 'pending'
             ORDER BY p.period_index DESC
             LIMIT 1) AS status
      FROM public.referrals r
     WHERE r.inviter_id = p_inviter
  )
  SELECT jsonb_build_object(
    'total', count(*),
    'active', count(*) FILTER (WHERE status = 'active'),
    'inactive', count(*) FILTER (WHERE status = 'inactive'),
    'pending', count(*) FILTER (WHERE status IS NULL)
  )
  FROM latest;
$$;
REVOKE ALL ON FUNCTION public.referral_status_summary(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.referral_status_summary(uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 5. Referral activity: app open heartbeat + period evaluation
-- ---------------------------------------------------------------------------

-- Called by the app shell for a signed-in user. If the caller was invited, the
-- open is recorded in the current activity period of that referral.
CREATE OR REPLACE FUNCTION public.record_referral_app_open()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_days integer;
  v_ref record;
  v_index integer;
  v_start timestamptz;
  v_touched integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'auth_required');
  END IF;

  v_days := public.monetization_referral_period_days();

  FOR v_ref IN
    SELECT id, inviter_id, joined_at FROM public.referrals WHERE referred_user_id = v_uid
  LOOP
    v_index := greatest(
      floor(extract(epoch FROM (now() - v_ref.joined_at)) / (v_days * 86400))::int,
      0
    );
    v_start := v_ref.joined_at + (v_index * v_days) * interval '1 day';

    INSERT INTO public.referral_activity_periods
      (referral_id, inviter_id, referred_user_id, period_index, period_start, period_end, opened_app_at)
    VALUES
      (v_ref.id, v_ref.inviter_id, v_uid, v_index, v_start, v_start + v_days * interval '1 day', now())
    ON CONFLICT (referral_id, period_index) DO UPDATE
      SET opened_app_at = coalesce(public.referral_activity_periods.opened_app_at, now());

    v_touched := v_touched + 1;
  END LOOP;

  UPDATE public.referrals SET last_active_at = now() WHERE referred_user_id = v_uid;

  RETURN jsonb_build_object('ok', true, 'referrals', v_touched);
END $$;
REVOKE ALL ON FUNCTION public.record_referral_app_open() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_referral_app_open() TO authenticated, service_role;

-- Evaluates the current activity period of every referral of an inviter.
-- Creators may evaluate their own referrals; admins may evaluate anyone's.
CREATE OR REPLACE FUNCTION public.sync_referral_activity(p_inviter uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid uuid := coalesce(p_inviter, auth.uid());
  v_days integer;
  v_ref record;
  v_index integer;
  v_start timestamptz;
  v_end timestamptz;
  v_opened timestamptz;
  v_video uuid;
  v_status text;
  v_summary jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF v_uid <> auth.uid() AND NOT coalesce(public.has_role(auth.uid(), 'admin'), false) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;

  v_days := public.monetization_referral_period_days();

  FOR v_ref IN
    SELECT id, inviter_id, referred_user_id, joined_at
      FROM public.referrals WHERE inviter_id = v_uid
  LOOP
    v_index := greatest(
      floor(extract(epoch FROM (now() - v_ref.joined_at)) / (v_days * 86400))::int,
      0
    );
    v_start := v_ref.joined_at + (v_index * v_days) * interval '1 day';
    v_end := v_start + v_days * interval '1 day';

    INSERT INTO public.referral_activity_periods
      (referral_id, inviter_id, referred_user_id, period_index, period_start, period_end)
    VALUES
      (v_ref.id, v_ref.inviter_id, v_ref.referred_user_id, v_index, v_start, v_end)
    ON CONFLICT (referral_id, period_index) DO NOTHING;

    -- (a) did the referred user open the app inside this period?
    SELECT p.opened_app_at INTO v_opened
      FROM public.referral_activity_periods p
     WHERE p.referral_id = v_ref.id AND p.period_index = v_index;

    IF v_opened IS NULL THEN
      SELECT max(r.last_active_at) INTO v_opened
        FROM public.referrals r
       WHERE r.id = v_ref.id AND r.last_active_at >= v_start AND r.last_active_at < least(v_end, now());
    END IF;

    -- (b) did the referred user publish a new original public video in it?
    SELECT v.id INTO v_video
      FROM public.videos v
     WHERE v.user_id = v_ref.referred_user_id
       AND v.created_at >= v_start
       AND v.created_at < least(v_end, now())
       AND v.is_removed = false
       AND v.visibility = 'public'
       AND v.is_original = true
       AND v.repost_of IS NULL
     ORDER BY v.created_at ASC
     LIMIT 1;

    IF v_opened IS NOT NULL AND v_video IS NOT NULL THEN
      v_status := 'active';
    ELSIF now() >= v_end THEN
      v_status := 'inactive';
    ELSE
      v_status := 'pending';
    END IF;

    UPDATE public.referral_activity_periods p
       SET opened_app_at = coalesce(p.opened_app_at, v_opened),
           published_video_id = coalesce(p.published_video_id, v_video),
           status = v_status,
           evaluated_at = now()
     WHERE p.referral_id = v_ref.id AND p.period_index = v_index;
  END LOOP;

  v_summary := public.referral_status_summary(v_uid);
  RETURN v_summary || jsonb_build_object('ok', true);
END $$;
REVOKE ALL ON FUNCTION public.sync_referral_activity(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sync_referral_activity(uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 6. Creator eligibility status (single source of truth for the dashboard)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.creator_monetization_status(p_user_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid uuid := coalesce(p_user_id, auth.uid());
  v_req jsonb;
  v_window integer;
  v_created timestamptz;
  v_followers bigint := 0;
  v_views bigint := 0;
  v_likes bigint := 0;
  v_originals bigint := 0;
  v_age integer := 0;
  v_refs jsonb;
  v_rows jsonb;
  v_app jsonb;
  v_payout jsonb;
  v_earnings jsonb;
  v_met boolean := false;
  v_approved boolean := false;
  v_creator_status text := 'none';
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  v_req := public.monetization_active_requirements();
  v_window := greatest(coalesce((v_req ->> 'views_period_days')::int, 30), 0);

  SELECT p.created_at, p.creator_status INTO v_created, v_creator_status
    FROM public.profiles p WHERE p.id = v_uid;
  IF v_created IS NULL THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;
  v_age := floor(extract(epoch FROM (now() - v_created)) / 86400)::int;

  -- Genuine followers: the follower account still exists and is not banned.
  SELECT count(*) INTO v_followers
    FROM public.follows f
    JOIN public.profiles follower ON follower.id = f.follower_id
   WHERE f.following_id = v_uid AND follower.is_banned = false;

  -- Original public videos only; removed, private and reposted videos never count.
  SELECT count(*) INTO v_originals
    FROM public.videos v
   WHERE v.user_id = v_uid
     AND v.is_removed = false
     AND v.visibility = 'public'
     AND v.is_original = true
     AND v.repost_of IS NULL;

  -- Genuine likes on those videos (no self-likes, no banned accounts).
  SELECT count(*) INTO v_likes
    FROM public.video_likes l
    JOIN public.videos v ON v.id = l.video_id
    JOIN public.profiles liker ON liker.id = l.user_id
   WHERE v.user_id = v_uid
     AND v.is_removed = false
     AND v.visibility = 'public'
     AND v.is_original = true
     AND v.repost_of IS NULL
     AND liker.is_banned = false
     AND l.user_id <> v_uid;

  -- Eligible views come from the verified view log, inside the configured window.
  SELECT count(*) INTO v_views
    FROM public.video_view_events e
   WHERE e.creator_id = v_uid
     AND e.is_eligible = true
     AND (v_window = 0 OR e.view_date >= ((now() AT TIME ZONE 'utc')::date - v_window));

  v_refs := public.referral_status_summary(v_uid);

  SELECT jsonb_agg(row ORDER BY ord) INTO v_rows FROM (
    SELECT 1 AS ord, jsonb_build_object(
      'key', 'followers', 'label', 'Followers',
      'current', v_followers, 'required', coalesce((v_req ->> 'min_followers')::int, 0)
    ) AS row
    UNION ALL SELECT 2, jsonb_build_object(
      'key', 'eligible_views', 'label', 'Eligible views',
      'current', v_views, 'required', coalesce((v_req ->> 'min_eligible_views')::int, 0),
      'window_days', v_window
    )
    UNION ALL SELECT 3, jsonb_build_object(
      'key', 'likes', 'label', 'Likes',
      'current', v_likes, 'required', coalesce((v_req ->> 'min_likes')::int, 0)
    )
    UNION ALL SELECT 4, jsonb_build_object(
      'key', 'active_referrals', 'label', 'Active referrals',
      'current', coalesce((v_refs ->> 'active')::bigint, 0),
      'required', coalesce((v_req ->> 'min_active_referrals')::int, 0)
    )
    UNION ALL SELECT 5, jsonb_build_object(
      'key', 'account_age', 'label', 'Account age',
      'current', v_age, 'required', coalesce((v_req ->> 'min_account_age_days')::int, 0),
      'unit', 'days'
    )
    UNION ALL SELECT 6, jsonb_build_object(
      'key', 'original_videos', 'label', 'Original public videos',
      'current', v_originals, 'required', coalesce((v_req ->> 'min_original_public_videos')::int, 0)
    )
  ) rows;

  v_met := NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_rows) r
     WHERE (r ->> 'current')::numeric < (r ->> 'required')::numeric
  );

  SELECT to_jsonb(a) INTO v_app
    FROM public.monetization_applications a
   WHERE a.user_id = v_uid
   ORDER BY a.submitted_at DESC
   LIMIT 1;

  SELECT to_jsonb(s) INTO v_payout FROM public.monetization_payout_settings s WHERE s.id = 1;

  v_approved := coalesce(v_app ->> 'status', '') = 'approved';

  SELECT jsonb_build_object(
      'pending_usd', coalesce(sum(creator_earnings_usd) FILTER (WHERE status = 'pending'), 0),
      'approved_usd', coalesce(sum(creator_earnings_usd) FILTER (WHERE status = 'approved'), 0),
      'paid_usd', coalesce(sum(creator_earnings_usd) FILTER (WHERE status = 'paid'), 0),
      'verified_total_usd', coalesce(sum(creator_earnings_usd) FILTER (WHERE status IN ('approved', 'paid')), 0),
      'events', count(*)
    ) INTO v_earnings
    FROM public.monetization_revenue_events
   WHERE creator_id = v_uid;

  RETURN jsonb_build_object(
    'user_id', v_uid,
    'requirements_version', coalesce((v_req ->> 'version')::int, 1),
    'effective_from', v_req ->> 'effective_from',
    'requirements', v_req,
    'requirements_rows', coalesce(v_rows, '[]'::jsonb),
    'metrics', jsonb_build_object(
      'followers', v_followers,
      'eligible_views', v_views,
      'likes', v_likes,
      'account_age_days', v_age,
      'original_public_videos', v_originals,
      'active_referrals', coalesce((v_refs ->> 'active')::bigint, 0)
    ),
    'referrals', coalesce(v_refs, '{}'::jsonb),
    'requirements_met', v_met,
    'application', v_app,
    'creator_status', v_creator_status,
    'payout', v_payout,
    'earnings', coalesce(v_earnings, '{}'::jsonb),
    'applications_enabled', coalesce((v_req ->> 'applications_enabled')::boolean, true),
    'monetization_active',
      v_approved
      AND coalesce((v_payout ->> 'earnings_enabled')::boolean, false)
      AND coalesce(v_payout ->> 'provider', 'none') <> 'none'
  );
END $$;
REVOKE ALL ON FUNCTION public.creator_monetization_status(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.creator_monetization_status(uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 7. Application workflow
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.submit_monetization_application()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_req jsonb;
  v_status jsonb;
  v_open uuid;
  v_last record;
  v_auto boolean;
  v_new_status text;
  v_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in required';
  END IF;

  v_req := public.monetization_active_requirements();
  IF coalesce((v_req ->> 'applications_enabled')::boolean, true) IS NOT TRUE THEN
    RAISE EXCEPTION 'Monetization applications are currently closed';
  END IF;

  SELECT id INTO v_open
    FROM public.monetization_applications
   WHERE user_id = v_uid AND status = 'pending'
   LIMIT 1;
  IF v_open IS NOT NULL THEN
    RAISE EXCEPTION 'You already have a pending application';
  END IF;

  SELECT status, reviewed_at INTO v_last
    FROM public.monetization_applications
   WHERE user_id = v_uid
   ORDER BY submitted_at DESC
   LIMIT 1;

  IF v_last.status = 'approved' THEN
    RAISE EXCEPTION 'Monetization is already approved for this account';
  END IF;

  IF v_last.status = 'rejected' AND v_last.reviewed_at IS NOT NULL
     AND now() < v_last.reviewed_at + coalesce((v_req ->> 'reapply_after_days')::int, 30) * interval '1 day' THEN
    RAISE EXCEPTION 'You can apply again later';
  END IF;

  -- The server re-checks every requirement; the client cannot submit a fake snapshot.
  v_status := public.creator_monetization_status(v_uid);
  IF NOT coalesce((v_status ->> 'requirements_met')::boolean, false) THEN
    RAISE EXCEPTION 'All monetization requirements must be met before applying';
  END IF;

  v_auto := coalesce(v_req ->> 'review_mode', 'manual') = 'auto_approve';
  v_new_status := CASE WHEN v_auto THEN 'approved' ELSE 'pending' END;

  INSERT INTO public.monetization_applications
    (user_id, status, requirements_version, requirements_snapshot, metrics_snapshot,
     reviewed_at, reviewed_by)
  VALUES
    (v_uid, v_new_status, coalesce((v_req ->> 'version')::int, 1), v_req,
     coalesce(v_status -> 'metrics', '{}'::jsonb) || jsonb_build_object('referrals', v_status -> 'referrals'),
     CASE WHEN v_auto THEN now() ELSE NULL END,
     CASE WHEN v_auto THEN v_uid ELSE NULL END)
  RETURNING id INTO v_id;

  IF v_auto THEN
    UPDATE public.profiles SET creator_status = 'approved', is_creator_unlocked = true WHERE id = v_uid;
  ELSE
    UPDATE public.profiles SET creator_status = 'pending' WHERE id = v_uid;
  END IF;

  INSERT INTO public.notifications (user_id, type, title, body)
  VALUES (
    v_uid, 'monetization',
    CASE WHEN v_auto THEN 'Monetization approved' ELSE 'Application received' END,
    CASE WHEN v_auto
      THEN 'Your creator monetization application was approved automatically after a server-side eligibility check.'
      ELSE 'Your creator monetization application was received and is waiting for review.'
    END
  );

  RETURN jsonb_build_object('id', v_id, 'status', v_new_status, 'auto_approved', v_auto);
END $$;
REVOKE ALL ON FUNCTION public.submit_monetization_application() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_monetization_application() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.list_monetization_applications(p_status text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in required';
  END IF;
  IF NOT (public.can_manage_monetization() OR coalesce(public.has_role(auth.uid(), 'admin'), false)) THEN
    RAISE EXCEPTION 'Admin access required';
  END IF;

  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id', a.id,
      'user_id', a.user_id,
      'username', p.username,
      'display_name', p.display_name,
      'status', a.status,
      'submitted_at', a.submitted_at,
      'reviewed_at', a.reviewed_at,
      'rejection_reason', a.rejection_reason,
      'requirements_version', a.requirements_version,
      'metrics', a.metrics_snapshot
    ) ORDER BY a.submitted_at DESC)
      FROM public.monetization_applications a
      LEFT JOIN public.profiles p ON p.id = a.user_id
     WHERE p_status IS NULL OR a.status = p_status
  ), '[]'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.list_monetization_applications(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_monetization_applications(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.review_monetization_application(
  p_id uuid,
  p_approve boolean,
  p_reason text DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_app public.monetization_applications;
  v_reason text := nullif(trim(coalesce(p_reason, '')), '');
  v_email text;
  v_status text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in required';
  END IF;
  IF NOT (public.can_manage_monetization() OR coalesce(public.has_role(auth.uid(), 'admin'), false)) THEN
    RAISE EXCEPTION 'Admin access required';
  END IF;
  IF p_approve IS FALSE AND (v_reason IS NULL OR length(v_reason) < 5) THEN
    RAISE EXCEPTION 'A rejection reason of at least 5 characters is required';
  END IF;

  SELECT * INTO v_app FROM public.monetization_applications WHERE id = p_id FOR UPDATE;
  IF v_app.id IS NULL THEN
    RAISE EXCEPTION 'Application not found';
  END IF;
  IF v_app.status <> 'pending' THEN
    RAISE EXCEPTION 'This application was already reviewed';
  END IF;

  v_status := CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END;

  UPDATE public.monetization_applications
     SET status = v_status,
         reviewed_at = now(),
         reviewed_by = auth.uid(),
         rejection_reason = CASE WHEN p_approve THEN NULL ELSE v_reason END
   WHERE id = p_id;

  IF p_approve THEN
    UPDATE public.profiles
       SET creator_status = 'approved', is_creator_unlocked = true
     WHERE id = v_app.user_id;
  ELSE
    UPDATE public.profiles SET creator_status = 'rejected' WHERE id = v_app.user_id;
  END IF;

  INSERT INTO public.notifications (user_id, type, title, body)
  VALUES (
    v_app.user_id, 'monetization',
    CASE WHEN p_approve THEN 'Monetization approved' ELSE 'Monetization application rejected' END,
    CASE WHEN p_approve
      THEN 'Your creator monetization application was approved.'
      ELSE 'Your creator monetization application was rejected: ' || v_reason
    END
  );

  SELECT email INTO v_email FROM auth.users WHERE id = auth.uid();

  INSERT INTO public.monetization_audit_log
    (actor_id, actor_email, action, entity, previous, next, changed_fields)
  VALUES (
    auth.uid(), v_email,
    CASE WHEN p_approve THEN 'application_approved' ELSE 'application_rejected' END,
    'monetization_application',
    jsonb_build_object('status', v_app.status),
    jsonb_build_object('status', v_status, 'rejection_reason', CASE WHEN p_approve THEN NULL ELSE v_reason END),
    to_jsonb(ARRAY['status', 'rejection_reason']::text[])
  );

  RETURN jsonb_build_object('id', p_id, 'status', v_status);
END $$;
REVOKE ALL ON FUNCTION public.review_monetization_application(uuid, boolean, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.review_monetization_application(uuid, boolean, text) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 8. Creator earnings history (verified rows only)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.creator_earnings_history(p_limit integer DEFAULT 50)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in required';
  END IF;

  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id', e.id,
      'provider', e.provider,
      'event_date', e.event_date,
      'eligible_views', e.eligible_views,
      'gross_revenue_usd', e.gross_revenue_usd,
      'creator_share_percent', e.creator_share_percent,
      'creator_earnings_usd', e.creator_earnings_usd,
      'status', e.status,
      'payout_reference', e.payout_reference,
      'verified_at', e.verified_at
    ) ORDER BY e.event_date DESC)
      FROM public.monetization_revenue_events e
     WHERE e.creator_id = v_uid
     LIMIT greatest(coalesce(p_limit, 50), 1)
  ), '[]'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.creator_earnings_history(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.creator_earnings_history(integer) TO authenticated, service_role;
