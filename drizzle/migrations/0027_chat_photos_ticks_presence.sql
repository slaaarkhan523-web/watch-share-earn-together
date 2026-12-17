ALTER TABLE public.messages
  ADD COLUMN image_path text,
  ADD COLUMN delivered_at timestamptz,
  ADD COLUMN read_at timestamptz;

CREATE INDEX messages_pair_date ON public.messages (sender_id, recipient_id, created_at DESC);
CREATE INDEX messages_unread ON public.messages (recipient_id, sender_id) WHERE read_at IS NULL;
CREATE INDEX messages_undelivered ON public.messages (recipient_id) WHERE delivered_at IS NULL;

ALTER POLICY message_send ON public.messages
  WITH CHECK (
    sender_id = (SELECT auth.uid())
    AND delivered_at IS NULL AND read_at IS NULL
    AND (image_path IS NULL OR image_path LIKE (SELECT auth.uid())::text || '/%')
  );

CREATE FUNCTION public.mark_messages_delivered() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE n integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  UPDATE public.messages SET delivered_at = now() WHERE recipient_id = auth.uid() AND delivered_at IS NULL;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

CREATE FUNCTION public.mark_chat_read(p_peer uuid) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE n integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  UPDATE public.messages SET read_at = now(), delivered_at = COALESCE(delivered_at, now())
   WHERE recipient_id = auth.uid() AND sender_id = p_peer AND read_at IS NULL;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

CREATE TABLE public.chat_presence (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  last_seen_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.chat_presence TO authenticated;
GRANT ALL ON public.chat_presence TO service_role;
ALTER TABLE public.chat_presence ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in people can read last seen" ON public.chat_presence FOR SELECT TO authenticated USING (true);

CREATE FUNCTION public.touch_chat_presence() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  INSERT INTO public.chat_presence(user_id, last_seen_at) VALUES (auth.uid(), now())
  ON CONFLICT (user_id) DO UPDATE SET last_seen_at = now();
END $$;

CREATE FUNCTION public.get_chat_list()
RETURNS TABLE(peer_id uuid, content text, has_photo boolean, sender_id uuid, created_at timestamptz, delivered_at timestamptz, read_at timestamptz, unread integer)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  WITH mine AS (
    SELECT m.*, CASE WHEN m.sender_id = (SELECT auth.uid()) THEN m.recipient_id ELSE m.sender_id END AS peer
      FROM public.messages m
     WHERE m.sender_id = (SELECT auth.uid()) OR m.recipient_id = (SELECT auth.uid())
  ), latest AS (
    SELECT DISTINCT ON (peer) * FROM mine ORDER BY peer, created_at DESC
  )
  SELECT l.peer, l.content, l.image_path IS NOT NULL, l.sender_id, l.created_at, l.delivered_at, l.read_at,
         (SELECT count(*)::integer FROM public.messages u
           WHERE u.recipient_id = (SELECT auth.uid()) AND u.sender_id = l.peer AND u.read_at IS NULL)
    FROM latest l ORDER BY l.created_at DESC LIMIT 100
$$;

REVOKE EXECUTE ON FUNCTION public.mark_messages_delivered(), public.mark_chat_read(uuid), public.touch_chat_presence(), public.get_chat_list() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_messages_delivered(), public.mark_chat_read(uuid), public.touch_chat_presence(), public.get_chat_list() TO authenticated, service_role;

ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;

CREATE POLICY "Chat photos upload to own folder" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'chat-photos' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
CREATE POLICY "Chat photos visible to sender and recipient" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'chat-photos' AND (
    (storage.foldername(name))[1] = (SELECT auth.uid())::text
    OR EXISTS (SELECT 1 FROM public.messages m WHERE m.image_path = objects.name AND m.recipient_id = (SELECT auth.uid()))
  ));
CREATE INDEX messages_image_path ON public.messages (image_path) WHERE image_path IS NOT NULL;

CREATE POLICY "Chat status listen" ON realtime.messages FOR SELECT TO authenticated
  USING (
    realtime.topic() LIKE 'online:%'
    OR (realtime.topic() LIKE 'typing:%' AND (SELECT auth.uid())::text = ANY (string_to_array(substr(realtime.topic(), 8), ':')))
  );
CREATE POLICY "Chat status send" ON realtime.messages FOR INSERT TO authenticated
  WITH CHECK (
    realtime.topic() = 'online:' || (SELECT auth.uid())::text
    OR (realtime.topic() LIKE 'typing:%' AND (SELECT auth.uid())::text = ANY (string_to_array(substr(realtime.topic(), 8), ':')))
  );