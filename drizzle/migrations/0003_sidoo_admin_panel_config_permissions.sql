ALTER TABLE public.app_settings ADD COLUMN app_name text NOT NULL DEFAULT 'Sidoo', ADD COLUMN logo_url text NOT NULL DEFAULT '', ADD COLUMN announcement text NOT NULL DEFAULT '', ADD COLUMN minimum_withdraw_coins integer NOT NULL DEFAULT 0, ADD COLUMN daily_upload_limit integer NOT NULL DEFAULT 2;
ALTER TABLE public.videos ADD COLUMN moderation_status text NOT NULL DEFAULT 'approved';
ALTER TABLE public.video_reports ADD COLUMN is_ignored boolean NOT NULL DEFAULT false;
CREATE TABLE public.admin_permissions (user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE, manage_users boolean NOT NULL DEFAULT false, manage_videos boolean NOT NULL DEFAULT false, manage_withdraws boolean NOT NULL DEFAULT false, created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.admin_permissions TO authenticated;
GRANT ALL ON public.admin_permissions TO service_role;
ALTER TABLE public.admin_permissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own admin permissions or main admin" ON public.admin_permissions FOR SELECT TO authenticated USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE INDEX videos_user_daily_upload_idx ON public.videos(user_id, created_at DESC);
CREATE INDEX video_reports_ignored_created_idx ON public.video_reports(is_ignored, created_at DESC);
CREATE OR REPLACE FUNCTION public.validate_admin_remote_config() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
IF NEW.daily_upload_limit NOT IN (0,1,2,3,5,10) THEN RAISE EXCEPTION 'Invalid upload limit'; END IF;
IF NEW.minimum_withdraw_coins < 0 OR NEW.coins_per_1000_pkr <= 0 THEN RAISE EXCEPTION 'Invalid earning or withdrawal rate'; END IF;
IF length(trim(NEW.app_name))=0 OR length(NEW.app_name)>60 THEN RAISE EXCEPTION 'Invalid app name'; END IF;
RETURN NEW; END $$;
CREATE TRIGGER validate_admin_remote_config BEFORE INSERT OR UPDATE ON public.app_settings FOR EACH ROW EXECUTE FUNCTION public.validate_admin_remote_config();
CREATE OR REPLACE FUNCTION public.enforce_daily_upload_limit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE lim integer; used integer; day_start timestamptz; BEGIN
IF EXISTS(select 1 from public.profiles where id=NEW.user_id and is_banned) THEN RAISE EXCEPTION 'Your account is blocked'; END IF;
SELECT daily_upload_limit INTO lim FROM public.app_settings WHERE id=1;
IF lim IS NULL OR lim=0 THEN RETURN NEW; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended(NEW.user_id::text,0));
day_start := date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';
SELECT count(*) INTO used FROM public.videos WHERE user_id=NEW.user_id AND created_at >= day_start AND created_at < day_start+interval '1 day';
IF used>=lim THEN RAISE EXCEPTION 'Aaj ki limit khatam ho gay'; END IF;
NEW.created_at := now();
RETURN NEW; END $$;
CREATE TRIGGER enforce_daily_upload_limit BEFORE INSERT ON public.videos FOR EACH ROW EXECUTE FUNCTION public.enforce_daily_upload_limit();
CREATE OR REPLACE FUNCTION public.enforce_withdraw_minimum() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE minimum integer; BEGIN SELECT minimum_withdraw_coins INTO minimum FROM public.app_settings WHERE id=1; IF NEW.coins_amount < coalesce(minimum,0) THEN RAISE EXCEPTION 'Amount is below the minimum withdrawal'; END IF; RETURN NEW; END $$;
CREATE TRIGGER enforce_withdraw_minimum BEFORE INSERT ON public.withdraw_requests FOR EACH ROW EXECUTE FUNCTION public.enforce_withdraw_minimum();
CREATE OR REPLACE FUNCTION public.admin_dashboard_totals() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT jsonb_build_object('users',(select count(*) from public.profiles),'videos',(select count(*) from public.videos where not is_removed),'earnings',(select coalesce(admob_total_revenue_usd,0) from public.app_settings where id=1),'withdraws',(select count(*) from public.withdraw_requests)); $$;
REVOKE ALL ON FUNCTION public.admin_dashboard_totals() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_dashboard_totals() TO service_role;
CREATE OR REPLACE FUNCTION public.guard_moderation_fields() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
IF current_user NOT IN ('postgres','service_role') AND NOT coalesce(public.has_role((select auth.uid()),'admin'),false) THEN
IF TG_TABLE_NAME='profiles' AND (to_jsonb(NEW)->'is_banned') IS DISTINCT FROM (to_jsonb(OLD)->'is_banned') THEN RAISE EXCEPTION 'Only administrators can change blocked status'; END IF;
IF TG_TABLE_NAME='videos' AND ((to_jsonb(NEW)->'moderation_status') IS DISTINCT FROM (to_jsonb(OLD)->'moderation_status') OR (to_jsonb(NEW)->'is_removed') IS DISTINCT FROM (to_jsonb(OLD)->'is_removed')) THEN RAISE EXCEPTION 'Only administrators can moderate videos'; END IF;
END IF; RETURN NEW; END $$;
CREATE TRIGGER guard_profile_block_status BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.guard_moderation_fields();
CREATE TRIGGER guard_video_moderation BEFORE UPDATE ON public.videos FOR EACH ROW EXECUTE FUNCTION public.guard_moderation_fields();