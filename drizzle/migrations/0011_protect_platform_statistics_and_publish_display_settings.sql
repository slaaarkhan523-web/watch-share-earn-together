CREATE TABLE public.app_public_settings AS SELECT id, admob_app_id, admob_banner_id, admob_interstitial_id, admob_rewarded_id, admob_native_id, ads_enabled, banner_enabled, interstitial_enabled, rewarded_enabled, native_enabled, video_ad_interval, chat_ad_interval, custom_banner_enabled, custom_banner_photo, custom_banner_link, app_name, logo_url, announcement, daily_upload_limit, earning_enabled, earning_banner_text, updated_at FROM public.app_settings;
ALTER TABLE public.app_public_settings ADD PRIMARY KEY (id);
GRANT SELECT ON public.app_public_settings TO anon, authenticated;
GRANT ALL ON public.app_public_settings TO service_role;
ALTER TABLE public.app_public_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public display settings are readable" ON public.app_public_settings FOR SELECT TO anon, authenticated USING (true);
COMMENT ON TABLE public.app_public_settings IS 'Read-only public projection of display configuration, synchronized from app_settings; excludes all internal financial statistics.';
CREATE FUNCTION public.sync_public_display_settings() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$ BEGIN
INSERT INTO public.app_public_settings SELECT NEW.id, NEW.admob_app_id, NEW.admob_banner_id, NEW.admob_interstitial_id, NEW.admob_rewarded_id, NEW.admob_native_id, NEW.ads_enabled, NEW.banner_enabled, NEW.interstitial_enabled, NEW.rewarded_enabled, NEW.native_enabled, NEW.video_ad_interval, NEW.chat_ad_interval, NEW.custom_banner_enabled, NEW.custom_banner_photo, NEW.custom_banner_link, NEW.app_name, NEW.logo_url, NEW.announcement, NEW.daily_upload_limit, NEW.earning_enabled, NEW.earning_banner_text, NEW.updated_at
ON CONFLICT (id) DO UPDATE SET admob_app_id=EXCLUDED.admob_app_id, admob_banner_id=EXCLUDED.admob_banner_id, admob_interstitial_id=EXCLUDED.admob_interstitial_id, admob_rewarded_id=EXCLUDED.admob_rewarded_id, admob_native_id=EXCLUDED.admob_native_id, ads_enabled=EXCLUDED.ads_enabled, banner_enabled=EXCLUDED.banner_enabled, interstitial_enabled=EXCLUDED.interstitial_enabled, rewarded_enabled=EXCLUDED.rewarded_enabled, native_enabled=EXCLUDED.native_enabled, video_ad_interval=EXCLUDED.video_ad_interval, chat_ad_interval=EXCLUDED.chat_ad_interval, custom_banner_enabled=EXCLUDED.custom_banner_enabled, custom_banner_photo=EXCLUDED.custom_banner_photo, custom_banner_link=EXCLUDED.custom_banner_link, app_name=EXCLUDED.app_name, logo_url=EXCLUDED.logo_url, announcement=EXCLUDED.announcement, daily_upload_limit=EXCLUDED.daily_upload_limit, earning_enabled=EXCLUDED.earning_enabled, earning_banner_text=EXCLUDED.earning_banner_text, updated_at=EXCLUDED.updated_at;
RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.sync_public_display_settings() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER sync_public_display_settings AFTER INSERT OR UPDATE ON public.app_settings FOR EACH ROW EXECUTE FUNCTION public.sync_public_display_settings();
DROP POLICY "Everyone can read app settings" ON public.app_settings;
CREATE POLICY "Only admins read internal app settings" ON public.app_settings FOR SELECT TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
REVOKE SELECT ON public.app_settings FROM anon;
GRANT SELECT ON public.app_settings TO authenticated;
ALTER PUBLICATION supabase_realtime ADD TABLE public.app_public_settings;