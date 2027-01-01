import { createFileRoute } from '@tanstack/react-router';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { z } from 'zod';
const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'POST,OPTIONS','Access-Control-Allow-Headers':'authorization,content-type','Cache-Control':'no-store'};
const json=(value:unknown,status=200)=>Response.json(value,{status,headers:CORS});
export const Route=createFileRoute('/api/public/thumbnail')({server:{handlers:{
  OPTIONS:async()=>new Response(null,{status:204,headers:CORS}),
  POST:async({request})=>{
    const token=(request.headers.get('authorization')??'').replace(/^Bearer\s+/i,'');if(!token)return json({error:'Sign in to save a thumbnail.'},401);
    const db=createClient<Database>(process.env['SUPABASE_URL']??'',process.env['SUPABASE_PUBLISHABLE_KEY']??'',{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:`Bearer ${token}`}}});
    const {data:auth,error}=await db.auth.getUser(token);if(error||!auth.user)return json({error:'Sign in to save a thumbnail.'},401);
    const input=z.object({id:z.string().uuid(),kind:z.enum(['post','chat'])}).safeParse(Object.fromEntries(new URL(request.url).searchParams));if(!input.success)return json({error:'Invalid thumbnail.'},400);
    const {supabaseAdmin}=await import('@/integrations/supabase/client.server');const {id,kind}=input.data;const me=auth.user.id;
    // Upload tickets belong only to their sender; an id from another account cannot establish ownership.
    const {data:target}=kind==='chat'?await db.from('messages').select('id,sender_id').eq('media_request_id',id).eq('sender_id',me).maybeSingle():await supabaseAdmin.from('video_upload_tickets').select('user_id').eq('bunny_video_id',id).eq('user_id',me).maybeSingle();
    if(!target)return json({error:'This upload was not found.'},403);
    if(request.headers.get('content-type')!=='image/jpeg')return json({error:'Invalid thumbnail image.'},400);
    const reader=request.body?.getReader();if(!reader)return json({error:'Missing thumbnail.'},400);const parts:Uint8Array[]=[];let length=0;
    for(;;){const chunk=await reader.read();if(chunk.done)break;length+=chunk.value.length;if(length>200000){await reader.cancel();return json({error:'Thumbnail is too large.'},413);}parts.push(chunk.value);}
    const bytes=new Uint8Array(length);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length;}if(bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)return json({error:'Invalid thumbnail image.'},400);
    const storage=await import('@/lib/bunny-storage.server');if(!storage.bunnyStorageReady())return json({error:'Thumbnail storage unavailable. Tap Retry.'},503);
    const path=`thumbnails/${me}/${id}.jpg`;const result=await storage.putBunnyPhoto(path,bytes.buffer);if(!result.ok)return json({error:`Thumbnail upload failed (HTTP ${result.status}): ${result.body}. Tap Retry.`},502);
    const url=storage.photoCdnUrl(path);
    if(kind==='chat'){const {data:saved,error}=await supabaseAdmin.from('messages').update({thumbnail_url:url}).eq('media_request_id',id).eq('sender_id',me).is('deleted_for_everyone_at',null).or('hidden_by_sender.eq.false,hidden_by_recipient.eq.false').select('id').maybeSingle();if(error)return json({error:'Thumbnail could not be saved. Tap Retry.'},500);if(!saved){await storage.deleteBunnyPhoto(path);return json({error:'This message is no longer available.'},409);}}
    return json({url});
  },
}}});
