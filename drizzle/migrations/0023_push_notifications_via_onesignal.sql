CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS pushed_at timestamptz;
CREATE OR REPLACE FUNCTION public.request_notification_push()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
BEGIN
  PERFORM net.http_post(
    url := 'https://watch-share-earn-together.lovable.app/api/public/push-notify',
    body := jsonb_build_object('id', NEW.id),
    headers := '{"Content-Type":"application/json"}'::jsonb
  );
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS notifications_request_push ON public.notifications;
CREATE TRIGGER notifications_request_push AFTER INSERT ON public.notifications
FOR EACH ROW EXECUTE FUNCTION public.request_notification_push();