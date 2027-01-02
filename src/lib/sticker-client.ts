import { supabase } from '@/integrations/supabase/client';
import type { ChatMessage } from './chat-client';
import type { Sticker } from './sticker-rules';
import { STICKER_MAX_BYTES, stickerHash } from './sticker-rules';
const ORIGIN=import.meta.env.DEV?'':'https://sidoo.app';
export async function myStickers(recent=false): Promise<Sticker[]> {
  const {data,error}=recent ? await supabase.from('recent_stickers').select('stickers(id,image_url)').order('used_at',{ascending:false}).limit(50) : await supabase.from('user_stickers').select('stickers(id,image_url)').order('created_at',{ascending:false}).limit(100);
  if(error)throw new Error(error.message);
  return (data??[]).flatMap(row=>row.stickers?[row.stickers]:[]);
}
export async function saveSticker(sticker: Sticker) {
  const {data}=await supabase.auth.getUser(); if(!data.user)throw new Error('Sign in to save stickers.');
  const {error}=await supabase.from('user_stickers').upsert({user_id:data.user.id,sticker_id:sticker.id},{onConflict:'user_id,sticker_id',ignoreDuplicates:true});if(error)throw new Error(error.message);
}
export async function removeSticker(id:string) { const {error}=await supabase.from('user_stickers').delete().eq('sticker_id',id); if(error)throw new Error(error.message); }
export async function uploadSticker(blob:Blob):Promise<Sticker> {
  if(blob.size>STICKER_MAX_BYTES)throw new Error('This sticker is too large. Try simplifying the drawing.');
  const hash=await stickerHash(await blob.arrayBuffer()); const {data}=await supabase.auth.getSession();if(!data.session)throw new Error('Sign in to create stickers.');
  const res=await fetch(`${ORIGIN}/api/public/sticker?hash=${hash}`,{method:'POST',headers:{Authorization:`Bearer ${data.session.access_token}`,'Content-Type':blob.type},body:blob});
  const result: {sticker?:Sticker;error?:string}=await res.json();if(!res.ok||!result.sticker)throw new Error(result.error??`Sticker upload failed (HTTP ${res.status}). Tap Retry.`);return result.sticker;
}
export async function sendSticker(me:string,peer:string,sticker:Sticker):Promise<ChatMessage> {const {data,error}=await supabase.from('messages').insert({sender_id:me,recipient_id:peer,content:'Sticker',message_type:'sticker',sticker_id:sticker.id,sticker_url:sticker.image_url}).select().single();if(error)throw new Error(error.message);return data;}
export async function recentEmojis():Promise<string[]> {const {data,error}=await supabase.from('recent_emojis').select('emoji').order('used_at',{ascending:false}).limit(40);if(error)throw new Error(error.message);return (data??[]).map(r=>r.emoji);}
export async function rememberEmoji(emoji:string) {const {data}=await supabase.auth.getUser();if(!data.user)return;const {error}=await supabase.from('recent_emojis').upsert({user_id:data.user.id,emoji,used_at:new Date().toISOString()});if(error)throw new Error(error.message);}
