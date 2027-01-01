CREATE TABLE public.chat_upload_tickets(id uuid PRIMARY KEY,sender_id uuid NOT NULL,recipient_id uuid NOT NULL,cancelled boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.chat_upload_tickets TO service_role; ALTER TABLE public.chat_upload_tickets ENABLE ROW LEVEL SECURITY;
CREATE INDEX chat_upload_tickets_sender_idx ON public.chat_upload_tickets(sender_id,created_at);
CREATE FUNCTION public.finish_chat_attachment(p_id uuid,p_sender uuid,p_recipient uuid,p_kind text,p_url text,p_duration double precision) RETURNS public.messages LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE ticket public.chat_upload_tickets; result public.messages; BEGIN
SELECT * INTO ticket FROM public.chat_upload_tickets WHERE id=p_id FOR UPDATE;
IF ticket.id IS NULL OR ticket.sender_id<>p_sender OR ticket.recipient_id<>p_recipient OR ticket.cancelled THEN RAISE EXCEPTION 'Upload cancelled'; END IF;
SELECT * INTO result FROM public.messages WHERE sender_id=p_sender AND media_request_id=p_id;
IF result.id IS NOT NULL THEN RETURN result; END IF;
IF EXISTS(SELECT 1 FROM public.user_blocks WHERE blocker_id=p_recipient AND blocked_id=p_sender OR blocker_id=p_sender AND blocked_id=p_recipient) THEN RAISE EXCEPTION 'You cannot send a message to this person'; END IF;
INSERT INTO public.messages(sender_id,recipient_id,content,message_type,media_url,media_duration,media_request_id) VALUES(p_sender,p_recipient,CASE WHEN p_kind='photo' THEN '📷 Photo' ELSE 'Video' END,p_kind,p_url,CASE WHEN p_kind='video' THEN p_duration ELSE NULL END,p_id) RETURNING * INTO result;
RETURN result; END $$;
REVOKE ALL ON FUNCTION public.finish_chat_attachment(uuid,uuid,uuid,text,text,double precision) FROM public,anon,authenticated; GRANT EXECUTE ON FUNCTION public.finish_chat_attachment(uuid,uuid,uuid,text,text,double precision) TO service_role;