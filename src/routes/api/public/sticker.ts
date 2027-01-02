import { createFileRoute } from '@tanstack/react-router';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { STICKER_MAX_BYTES, stickerDimensions, stickerHash } from '@/lib/sticker-rules';
const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'POST,OPTIONS','Access-Control-Allow-Headers':'authorization,content-type','Cache-Control':'no-store'};
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:CORS});
export const Route=createFileRoute('/api/public/sticker')({server:{handlers:{
 OPTIONS:async()=>new Response(null,{status:204,headers:CORS}),
 POST:async({request})=>{
  const token=(request.headers.get('authorization')??'').replace(/^Bearer\s+/i,'');if(!token)return json({error:'Sign in to create stickers.'},401);
  const db=createClient<Database>(process.env['SUPABASE_URL']??'',process.env['SUPABASE_PUBLISHABLE_KEY']??'',{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:`Bearer ${token}`}}});
  const {data:auth,error}=await db.auth.getUser(token);if(error||!auth.user)return json({error:'Sign in to create stickers.'},401);
  if(!['image/webp','image/png'].includes(request.headers.get('content-type')??''))return json({error:'Choose a WebP or PNG sticker.'},400);
  const reader=request.body?.getReader();if(!reader)return json({error:'Missing sticker.'},400);
  const parts:Uint8Array[]=[];let length=0;for(;;){const chunk=await reader.read();if(chunk.done)break;length+=chunk.value.length;if(length>STICKER_MAX_BYTES){await reader.cancel();return json({error:'Sticker is too large.'},413);}parts.push(chunk.value);}
  const bytes=new Uint8Array(length);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length;}
  const size=stickerDimensions(bytes);if(!size||size.width<1||size.height<1||size.width>512||size.height>512)return json({error:'Sticker must be at most 512 × 512 pixels.'},400);
  const hash=await stickerHash(bytes.buffer);if(hash!==new URL(request.url).searchParams.get('hash'))return json({error:'Sticker fingerprint does not match.'},400);
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');const storage=await import('@/lib/bunny-storage.server');
  const path=`stickers/${hash}.webp`;const url=storage.photoCdnUrl(path);
  const reservation=await supabaseAdmin.rpc('reserve_sticker',{p_user:auth.user.id,p_hash:hash,p_url:url});if(reservation.error)return json({error:reservation.error.message},400);
  const slot=reservation.data as {id?:string;busy?:boolean;ready?:boolean};if(slot.busy)return json({error:'This sticker is being saved. Tap Retry shortly.'},409);if(!slot.id)return json({error:'Sticker could not be reserved. Tap Retry.'},500);
  if(!slot.ready){
   if(!storage.bunnyStorageReady())return json({error:'Sticker storage is unavailable. Tap Retry.'},503);
   // A lost PUT response must never re-upload a file: inspect its deterministic path first.
   const exists=await storage.bunnyPhotoExists(path);if(exists===null)return json({error:'Sticker storage could not be checked. Tap Retry.'},502);
   if(!exists){const result=await storage.putBunnyPhoto(path,bytes.buffer);if(!result.ok)return json({error:`Sticker upload failed (HTTP ${result.status}): ${result.body}. Tap Retry.`},502);}
   const {error}=await supabaseAdmin.from('stickers').update({ready:true}).eq('id',slot.id);if(error)return json({error:'Sticker could not be saved. Tap Retry.'},500);
  }
  const {error:saveError}=await supabaseAdmin.from('user_stickers').upsert({user_id:auth.user.id,sticker_id:slot.id},{onConflict:'user_id,sticker_id',ignoreDuplicates:true});if(saveError)return json({error:saveError.message},400);
  return json({sticker:{id:slot.id,image_url:url}});
 },
}}});
