REVOKE ALL ON public.app_public_settings FROM anon, authenticated;
GRANT SELECT ON public.app_public_settings TO anon, authenticated;
DROP POLICY "Public display settings are readable" ON public.app_public_settings;
CREATE POLICY "Public display settings are readable" ON public.app_public_settings FOR SELECT TO anon, authenticated USING (id = 1);