ALTER TABLE public.messages
  ADD COLUMN hidden_by_sender boolean NOT NULL DEFAULT false,
  ADD COLUMN hidden_by_recipient boolean NOT NULL DEFAULT false;

ALTER POLICY message_read ON public.messages
  USING ((sender_id = (SELECT auth.uid()) AND NOT hidden_by_sender)
      OR (recipient_id = (SELECT auth.uid()) AND NOT hidden_by_recipient));

ALTER POLICY message_send ON public.messages
  WITH CHECK (sender_id = (SELECT auth.uid()) AND delivered_at IS NULL AND read_at IS NULL
    AND NOT hidden_by_sender AND NOT hidden_by_recipient
    AND (image_path IS NULL OR image_path LIKE ((SELECT auth.uid())::text || '/%')));

CREATE OR REPLACE FUNCTION public.delete_chat_message(p_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE n integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  UPDATE public.messages
     SET hidden_by_sender = hidden_by_sender OR sender_id = auth.uid(),
         hidden_by_recipient = hidden_by_recipient OR recipient_id = auth.uid()
   WHERE id = p_id AND (sender_id = auth.uid() OR recipient_id = auth.uid());
  GET DIAGNOSTICS n = ROW_COUNT;
  DELETE FROM public.messages WHERE id = p_id AND hidden_by_sender AND hidden_by_recipient;
  RETURN n > 0;
END $$;

CREATE OR REPLACE FUNCTION public.delete_chat(p_peer uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE n integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  UPDATE public.messages
     SET hidden_by_sender = hidden_by_sender OR sender_id = auth.uid(),
         hidden_by_recipient = hidden_by_recipient OR recipient_id = auth.uid()
   WHERE (sender_id = auth.uid() AND recipient_id = p_peer AND NOT hidden_by_sender)
      OR (recipient_id = auth.uid() AND sender_id = p_peer AND NOT hidden_by_recipient);
  GET DIAGNOSTICS n = ROW_COUNT;
  DELETE FROM public.messages
   WHERE hidden_by_sender AND hidden_by_recipient
     AND ((sender_id = auth.uid() AND recipient_id = p_peer) OR (recipient_id = auth.uid() AND sender_id = p_peer));
  RETURN n;
END $$;

REVOKE ALL ON FUNCTION public.delete_chat_message(uuid), public.delete_chat(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_chat_message(uuid), public.delete_chat(uuid) TO authenticated;

GRANT DELETE ON public.notifications TO authenticated;
CREATE POLICY "Users can delete own notifications" ON public.notifications
  FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));