import { supabase } from '@/integrations/supabase/client';
import type { ChatMessage } from './chat-client';
import { chatMediaError, type ChatMediaKind } from './chat-media-rules';
import { compressPhoto } from './photo-compress';
const ORIGIN = import.meta.env.DEV ? '' : 'https://sidoo.app';
export type MediaDraft = { id:string; file:File; kind:ChatMediaKind; duration:number; blob?:Blob; thumbnailUrl?:string };
export async function sendChatMedia(peer:string,draft:MediaDraft,progress:(n:number)=>void,signal:AbortSignal):Promise<ChatMessage> {
  const invalid = chatMediaError(draft.kind,draft.file.size); if (invalid) throw new Error(invalid);
  const { data } = await supabase.auth.getSession(); if (!data.session) throw new Error('Sign in to send an attachment.');
  if (!draft.blob) draft.blob = draft.kind === 'photo' ? await compressPhoto(draft.file) : draft.file;
  if (signal.aborted) throw new DOMException('Upload cancelled','AbortError');
  return new Promise((resolve,reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST',`${ORIGIN}/api/public/chat-media?peer=${peer}&id=${draft.id}&kind=${draft.kind}&duration=${draft.duration}`);
    xhr.setRequestHeader('Authorization',`Bearer ${data.session!.access_token}`);
    const type = draft.blob?.type || (draft.kind === 'photo' ? 'image/jpeg' : /\.webm$/i.test(draft.file.name) ? 'video/webm' : /\.mov$/i.test(draft.file.name) ? 'video/quicktime' : 'video/mp4');
    xhr.setRequestHeader('Content-Type',type); xhr.timeout=300000;
    const abort = () => xhr.abort(); signal.addEventListener('abort',abort,{ once:true });
    const fail = (message:string) => reject(new Error(message));
    xhr.upload.onprogress=e=>{ if(e.lengthComputable) progress(Math.round(e.loaded/e.total*100)); };
    xhr.onerror=()=>fail('No connection. Your file is kept. Tap Retry.');
    xhr.ontimeout=()=>fail('Upload took too long. Your file is kept. Tap Retry.');
    xhr.onabort=()=>reject(new DOMException('Upload cancelled','AbortError'));
    xhr.onloadend=()=>signal.removeEventListener('abort',abort);
    xhr.onload=async()=>{ let reply:{ message?:ChatMessage; error?:string }={}; try { reply=JSON.parse(xhr.responseText); } catch { /* status fallback */ }
      if(xhr.status>=200 && xhr.status<300 && reply.message) {
        if(draft.kind==='video'&&!draft.thumbnailUrl)try {const {saveUploadThumbnail}=await import('@/lib/thumbnails');draft.thumbnailUrl=await saveUploadThumbnail(draft.file,draft.id,'chat',data.session!.access_token);}catch(error){console.warn('Sent attachment uses its video frame because thumbnail saving failed.',error instanceof Error?error.message:'');}
        resolve({...reply.message,...(draft.thumbnailUrl?{thumbnail_url:draft.thumbnailUrl}:{})});
      } else fail(reply.error || `Attachment upload failed (HTTP ${xhr.status}). Tap Retry.`); };
    xhr.send(draft.blob);
  });
}

export async function cancelChatMedia(peer:string,id:string):Promise<void>{
  const {data}=await supabase.auth.getSession();if(!data.session)return;
  const response=await fetch(`${ORIGIN}/api/public/chat-media`,{method:'DELETE',headers:{Authorization:`Bearer ${data.session.access_token}`,'Content-Type':'application/json'},body:JSON.stringify({peer,id})});
  if(!response.ok)throw new Error('Upload cancelled. File cleanup could not finish. Tap Cancel to retry.');
}
