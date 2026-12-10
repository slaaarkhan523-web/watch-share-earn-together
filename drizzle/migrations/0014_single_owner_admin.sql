CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
    AND (_role <> 'admin' OR EXISTS (SELECT 1 FROM auth.users u WHERE u.id = _user_id AND lower(u.email) = 'salssla0119@gmail.com' AND u.email_confirmed_at IS NOT NULL));
$$;

CREATE OR REPLACE FUNCTION public.guard_single_admin()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.role = 'admin' AND NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = NEW.user_id AND lower(u.email) = 'salssla0119@gmail.com') THEN
    RAISE EXCEPTION 'Only the owner account can be an admin';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_single_admin ON public.user_roles;
CREATE TRIGGER guard_single_admin BEFORE INSERT OR UPDATE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.guard_single_admin();

DELETE FROM public.admin_permissions WHERE user_id IS NOT NULL;
CREATE OR REPLACE FUNCTION public.block_sub_admins()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $$ BEGIN RAISE EXCEPTION 'Sub-admin access is disabled'; END $$;
DROP TRIGGER IF EXISTS block_sub_admins ON public.admin_permissions;
CREATE TRIGGER block_sub_admins BEFORE INSERT OR UPDATE ON public.admin_permissions FOR EACH ROW EXECUTE FUNCTION public.block_sub_admins();
COMMENT ON TABLE public.admin_permissions IS 'DEPRECATED: sub-admins retired; only the owner email is admin';

CREATE OR REPLACE FUNCTION public.admin_revenue_totals()
 RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT jsonb_build_object(
    'total_usd', COALESCE(sum(total_revenue_usd),0)::float8,
    'platform_usd', COALESCE(sum(admin_revenue_usd),0)::float8,
    'creator_usd', COALESCE(sum(creator_revenue_usd),0)::float8,
    'ad_views', count(*))
  FROM public.ad_revenue_events;
$$;
REVOKE ALL ON FUNCTION public.admin_revenue_totals() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_revenue_totals() TO service_role;