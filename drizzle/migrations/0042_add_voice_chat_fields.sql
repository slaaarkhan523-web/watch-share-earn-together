ALTER TABLE public.messages ADD COLUMN message_type text NOT NULL DEFAULT 'text', ADD COLUMN voice_url text, ADD COLUMN voice_duration numeric, ADD COLUMN voice_listened_at timestamptz, ADD COLUMN voice_request_id uuid;
CREATE UNIQUE INDEX messages_voice_request_idx ON public.messages(sender_id,voice_request_id) WHERE voice_request_id IS NOT NULL;
CREATE FUNCTION public.validate_voice_message() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF NEW.message_type NOT IN ('text','voice') THEN RAISE EXCEPTION 'Invalid message type'; END IF;
 IF NEW.message_type='voice' AND (NEW.voice_duration IS NULL OR NEW.voice_duration <= 0 OR NEW.voice_duration > 300 OR NEW.voice_request_id IS NULL OR NEW.image_path IS NOT NULL OR NEW.voice_listened_at IS NOT NULL OR NEW.voice_url IS NULL OR NEW.voice_url NOT IN ('https://sidoo-pictures.b-cdn.net/voice/'||NEW.sender_id::text||'/'||NEW.voice_request_id::text||'.m4a','https://sidoo-pictures.b-cdn.net/voice/'||NEW.sender_id::text||'/'||NEW.voice_request_id::text||'.webm')) THEN RAISE EXCEPTION 'Invalid voice message'; END IF;
 IF NEW.message_type='text' AND (NEW.voice_url IS NOT NULL OR NEW.voice_duration IS NOT NULL OR NEW.voice_request_id IS NOT NULL OR NEW.voice_listened_at IS NOT NULL) THEN RAISE EXCEPTION 'Invalid voice fields'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_voice_insert BEFORE INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.validate_voice_message();
CREATE FUNCTION public.mark_voice_listened(p_id uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
 UPDATE public.messages SET voice_listened_at=coalesce(voice_listened_at,now()) WHERE id=p_id AND recipient_id=(select auth.uid()) AND message_type='voice' AND NOT hidden_by_recipient AND deleted_for_everyone_at IS NULL;
 GET DIAGNOSTICS n=ROW_COUNT; RETURN n>0;
END $$;
REVOKE ALL ON FUNCTION public.mark_voice_listened(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mark_voice_listened(uuid) TO authenticated;
CREATE TABLE public.voice_media_cleanup (id uuid PRIMARY KEY, sender_id uuid NOT NULL, recipient_id uuid NOT NULL, audio_url text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.voice_media_cleanup TO service_role;
ALTER TABLE public.voice_media_cleanup ENABLE ROW LEVEL SECURITY;
CREATE INDEX voice_cleanup_sender_idx ON public.voice_media_cleanup(sender_id,created_at);
CREATE INDEX voice_cleanup_recipient_idx ON public.voice_media_cleanup(recipient_id,created_at);
CREATE FUNCTION public.queue_voice_cleanup() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF OLD.voice_url IS NOT NULL AND (TG_OP='DELETE' OR NEW.deleted_for_everyone_at IS NOT NULL OR (NEW.hidden_by_sender AND NEW.hidden_by_recipient)) THEN
 INSERT INTO public.voice_media_cleanup(id,sender_id,recipient_id,audio_url) VALUES(OLD.id,OLD.sender_id,OLD.recipient_id,OLD.voice_url) ON CONFLICT(id) DO NOTHING;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;
CREATE TRIGGER queue_voice_media AFTER UPDATE OR DELETE ON public.messages FOR EACH ROW EXECUTE FUNCTION public.queue_voice_cleanup();