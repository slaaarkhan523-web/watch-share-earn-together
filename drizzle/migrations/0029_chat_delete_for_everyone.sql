ALTER TABLE public.messages ADD COLUMN deleted_for_everyone_at timestamptz;

ALTER POLICY message_send ON public.messages
  WITH CHECK (sender_id = (SELECT auth.uid()) AND delivered_at IS NULL AND read_at IS NULL
    AND NOT hidden_by_sender AND NOT hidden_by_recipient AND deleted_for_everyone_at IS NULL
    AND (image_path IS NULL OR image_path LIKE ((SELECT auth.uid())::text || '/%')));

CREATE OR REPLACE FUNCTION public.delete_chat_message_for_everyone(p_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE n integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  UPDATE public.messages
     SET content = 'This message was deleted', image_path = NULL, deleted_for_everyone_at = now()
   WHERE id = p_id AND sender_id = auth.uid() AND NOT hidden_by_sender AND deleted_for_everyone_at IS NULL;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n > 0;
END $$;

REVOKE ALL ON FUNCTION public.delete_chat_message_for_everyone(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_chat_message_for_everyone(uuid) TO authenticated;