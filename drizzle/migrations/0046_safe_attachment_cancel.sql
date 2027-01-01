CREATE FUNCTION public.cancel_chat_attachment(p_id uuid,p_sender uuid,p_recipient uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE ticket public.chat_upload_tickets; BEGIN
INSERT INTO public.chat_upload_tickets(id,sender_id,recipient_id,cancelled) VALUES(p_id,p_sender,p_recipient,true) ON CONFLICT DO NOTHING;
SELECT * INTO ticket FROM public.chat_upload_tickets WHERE id=p_id FOR UPDATE;
IF ticket.sender_id<>p_sender OR ticket.recipient_id<>p_recipient THEN RAISE EXCEPTION 'This upload belongs to another account'; END IF;
IF EXISTS(SELECT 1 FROM public.messages WHERE sender_id=p_sender AND media_request_id=p_id) THEN RETURN false; END IF;
UPDATE public.chat_upload_tickets SET cancelled=true WHERE id=p_id; RETURN true; END $$;
REVOKE ALL ON FUNCTION public.cancel_chat_attachment(uuid,uuid,uuid) FROM public,anon,authenticated; GRANT EXECUTE ON FUNCTION public.cancel_chat_attachment(uuid,uuid,uuid) TO service_role;