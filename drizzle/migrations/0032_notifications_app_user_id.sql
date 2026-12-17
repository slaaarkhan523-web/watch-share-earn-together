ALTER TABLE public.notifications
  ADD COLUMN app_user_id uuid GENERATED ALWAYS AS (CASE WHEN type IN ('like','comment','follow','message','broadcast') THEN user_id END) STORED;
COMMENT ON COLUMN public.notifications.app_user_id IS 'Owner id only for the social alert kinds the Android app shows; live listeners in the app filter on it so other kinds are never delivered.';