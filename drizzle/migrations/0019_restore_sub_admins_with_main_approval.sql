DROP TRIGGER IF EXISTS block_sub_admins ON public.admin_permissions;
ALTER TABLE public.withdraw_requests ADD COLUMN IF NOT EXISTS sub_admin_approved_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS withdraw_requests_sub_admin_idx ON public.withdraw_requests(sub_admin_approved_by);