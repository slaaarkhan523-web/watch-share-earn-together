import { createFileRoute } from '@tanstack/react-router';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { z } from 'zod';
import { chatMediaLimit, chatMediaError } from '@/lib/chat-media-rules';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST,DELETE,OPTIONS', 'Access-Control-Allow-Headers': 'authorization,content-type', 'Cache-Control': 'no-store' };
const json = (value: unknown,status = 200) => Response.json(value,{ status,headers:CORS });
export const Route = createFileRoute('/api/public/chat-media')({ server: { handlers: {
  OPTIONS: async () => new Response(null,{ status:204,headers:CORS }),
  DELETE: async ({ request }) => {
    const token=(request.headers.get('authorization')??'').replace(/^Bearer\s+/i,'');
    if(!token)return json({error:'Sign in to cancel.'},401);
    const db=createClient<Database>(process.env['SUPABASE_URL']??'',process.env['SUPABASE_PUBLISHABLE_KEY']??'',{auth:{persistSession:false,autoRefreshToken:false}});
    const {data:auth,error}=await db.auth.getUser(token);
    if(error||!auth.user)return json({error:'Sign in to cancel.'},401);
    const input=z.object({id:z.string().uuid(),peer:z.string().uuid()}).safeParse(await request.json().catch(()=>null));
    if(!input.success)return json({error:'Invalid upload.'},400);
    const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
    const result=await supabaseAdmin.rpc('cancel_chat_attachment',{p_id:input.data.id,p_sender:auth.user.id,p_recipient:input.data.peer});
    if(result.error)return json({error:result.error.message},403);
    if(result.data){const storage=await import('@/lib/bunny-storage.server');for(const ext of ['jpg','mp4','mov','webm']){const removed=await storage.deleteBunnyPhoto(`chat/${auth.user.id}/${input.data.id}.${ext}`);if(!removed.ok)return json({error:'Cancelled, but file cleanup needs Retry.'},502);}}
    return json({ok:true,cancelled:result.data});
  },
  POST: async ({ request }) => {
    const token = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i,'');
    if (!token) return json({ error:'Sign in to send an attachment.' },401);
    const db = createClient<Database>(process.env['SUPABASE_URL'] ?? '',process.env['SUPABASE_PUBLISHABLE_KEY'] ?? '',{ auth:{ persistSession:false,autoRefreshToken:false },global:{ headers:{ Authorization:`Bearer ${token}` } } });
    const { data:auth,error:authError } = await db.auth.getUser(token);
    if (authError || !auth.user) return json({ error:'Sign in to send an attachment.' },401);
    const input = z.object({ peer:z.string().uuid(),id:z.string().uuid(),kind:z.enum(['photo','video']),duration:z.coerce.number().finite().nonnegative().default(0) }).safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!input.success || input.data.peer === auth.user.id) return json({ error:'Invalid attachment.' },400);
    const { peer,id,kind,duration } = input.data; const me = auth.user.id;
    const { data:existing,error:existingError } = await db.from('messages').select('*').eq('sender_id',me).eq('media_request_id',id).maybeSingle();
    if (existingError) return json({ error:'Attachment could not be checked. Please retry.' },503);
    if (existing) return existing.recipient_id === peer ? json({ message:existing }) : json({ error:'Invalid attachment reference.' },409);
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    await supabaseAdmin.from('chat_upload_tickets').insert({ id, sender_id:me, recipient_id:peer });
    const { data:ticket, error:ticketError } = await supabaseAdmin.from('chat_upload_tickets').select('sender_id,recipient_id,cancelled').eq('id',id).single();
    if(ticketError) return json({ error:'Upload could not be prepared. Tap Retry.' },503);
    if(ticket.sender_id!==me || ticket.recipient_id!==peer) return json({ error:'This upload belongs to another account.' },403);
    if(ticket.cancelled) return json({ error:'Upload cancelled.' },409);
    const { data:person } = await db.from('profiles_public').select('id').eq('id',peer).maybeSingle();
    const { data:blocked,error:blockError } = await db.rpc('is_blocked_by',{ p_owner:peer });
    if (!person || blockError || blocked) return json({ error:'You cannot send a message to this person.' },403);
    const mime = (request.headers.get('content-type') ?? '').split(';')[0];
    const extension = mime === 'image/jpeg' ? 'jpg' : mime === 'video/mp4' ? 'mp4' : mime === 'video/quicktime' ? 'mov' : mime === 'video/webm' ? 'webm' : null;
    if (!extension || (kind === 'photo' ? extension !== 'jpg' : extension === 'jpg' || duration <= 0)) return json({ error:'Please choose a supported photo or video.' },400);
    const declared = Number(request.headers.get('content-length') ?? 0);
    if (declared > chatMediaLimit(kind)) return json({ error:chatMediaError(kind,declared) },413);
    const storage = await import('@/lib/bunny-storage.server');
    if (!storage.bunnyStorageReady()) return json({ error:'Attachment uploads are unavailable. Please retry later.' },503);
    const reader = request.body?.getReader(); if (!reader) return json({ error:'Please choose a file.' },400);
    const first = await reader.read().catch(() => null);
    if (!first || first.done || !first.value.length) return json({ error:'The file could not be read.' },400);
    const head = first.value;
    const valid = extension === 'jpg' ? head[0] === 255 && head[1] === 216 && head[2] === 255 : extension === 'webm' ? head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3 : String.fromCharCode(...head.slice(4,8)) === 'ftyp';
    if (!valid) { await reader.cancel(); return json({ error:'This file could not be read. Choose another file.' },400); }
    let length = 0; let firstChunk = true; let overflow = false;
    const body = new ReadableStream<Uint8Array>({ async pull(controller) {
      try {
        const part = firstChunk ? { done:false,value:head } : await reader.read(); firstChunk = false;
        if (part.done) { controller.close(); return; }
        length += part.value.byteLength;
        if (length > chatMediaLimit(kind)) { overflow = true; await reader.cancel(); controller.error(new Error('File too big')); return; }
        controller.enqueue(part.value);
      } catch(e) { controller.error(e); }
    }, cancel: () => reader.cancel() });
    const path = `chat/${me}/${id}.${extension}`;
    let response:Response;
    try { response = await fetch(`https://sg.storage.bunnycdn.com/sidoo-pictures/${path}`,{ method:'PUT',headers:{ AccessKey:(process.env['BUNNY_STORAGE_PASSWORD'] ?? '').trim(),'Content-Type':mime ?? 'application/octet-stream' },body,duplex:'half' } as RequestInit & { duplex:string }); }
    catch { return json({ error:overflow ? chatMediaError(kind,length) : 'Upload interrupted. Your file is kept. Tap Retry.' },overflow ? 413 : 502); }
    if (!response.ok) { const reply = await response.text(); console.error('Chat attachment upload failed',response.status,reply.slice(0,500)); return json({ error:`Attachment upload failed (HTTP ${response.status}): ${reply || 'No details'}. Tap Retry.` },502); }
    const { data:message,error } = await supabaseAdmin.rpc('finish_chat_attachment',{ p_id:id,p_sender:me,p_recipient:peer,p_kind:kind,p_url:storage.photoCdnUrl(path),p_duration:duration });
    if (error) {
      const { data:saved } = await db.from('messages').select('*').eq('sender_id',me).eq('media_request_id',id).maybeSingle();
      if (saved) return json({ message:saved });
      const { data:cancelled } = await supabaseAdmin.from('chat_upload_tickets').select('cancelled').eq('id',id).single();
      if(cancelled?.cancelled) await storage.deleteBunnyPhoto(path);
      return json({ error:`Attachment could not be saved: ${error.message}. Your file is kept. Tap Retry.` },500);
    }
    return json({ message });
  },
} } });
