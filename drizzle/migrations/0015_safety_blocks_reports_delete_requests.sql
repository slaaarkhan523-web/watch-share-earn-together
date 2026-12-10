CREATE TABLE public.user_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  blocker_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);
CREATE INDEX ON public.user_blocks (blocked_id);
ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own blocks read" ON public.user_blocks FOR SELECT TO authenticated USING (blocker_id = (select auth.uid()));
CREATE POLICY "Own blocks insert" ON public.user_blocks FOR INSERT TO authenticated WITH CHECK (blocker_id = (select auth.uid()));
CREATE POLICY "Own blocks delete" ON public.user_blocks FOR DELETE TO authenticated USING (blocker_id = (select auth.uid()));

CREATE TABLE public.profile_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reported_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason text NOT NULL DEFAULT 'Community guideline violation' CHECK (char_length(reason) <= 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (reporter_id <> reported_id)
);
CREATE INDEX ON public.profile_reports (reporter_id);
CREATE INDEX ON public.profile_reports (reported_id);
ALTER TABLE public.profile_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Reporter or admin read" ON public.profile_reports FOR SELECT TO authenticated USING (reporter_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Report profiles" ON public.profile_reports FOR INSERT TO authenticated WITH CHECK (reporter_id = (select auth.uid()));

CREATE TABLE public.data_delete_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 500),
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.data_delete_requests (user_id, created_at DESC);
ALTER TABLE public.data_delete_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own or admin read delete requests" ON public.data_delete_requests FOR SELECT TO authenticated USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Request own data delete" ON public.data_delete_requests FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()) AND status = 'pending');