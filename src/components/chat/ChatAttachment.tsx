import { useEffect,useRef,useState } from 'react';
import { Paperclip } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { sendChatMedia,cancelChatMedia,type MediaDraft } from '@/lib/chat-media-client';
import { chatMediaError } from '@/lib/chat-media-rules';
import { PHOTO_ACCEPT,VIDEO_ACCEPT,isAllowedPhoto,isAllowedVideo } from '@/lib/upload-rules';
import { readVideoSeconds } from '@/lib/video-upload';
import type { ChatMessage } from '@/lib/chat-client';
export function ChatAttachment({ peer,disabled,onSent,onBusy }:{ peer:string;disabled:boolean;onSent:(m:ChatMessage)=>void;onBusy:(busy:boolean)=>void }) {
  const input=useRef<HTMLInputElement>(null); const controller=useRef<AbortController | null>(null);
  const [draft,setDraft]=useState<MediaDraft | null>(null); const [busy,setBusy]=useState(false); const [error,setError]=useState(''); const [progress,setProgress]=useState(0);
  useEffect(()=>()=>controller.current?.abort(),[]);
  const send=async(value:MediaDraft)=>{ const abort=new AbortController();controller.current=abort;setBusy(true);onBusy(true);setError('');setProgress(0);
    try { const message=await sendChatMedia(peer,value,setProgress,abort.signal);onSent(message);setDraft(null); }
    catch(e) { if(!abort.signal.aborted) setError(e instanceof Error ? e.message : 'Attachment could not be sent. Tap Retry.'); }
    finally {setBusy(false);onBusy(false);} };
  const pick=async(file:File | undefined)=>{ if(!file)return;const kind=isAllowedPhoto(file)?'photo':isAllowedVideo(file)?'video':null;
    if(!kind){setError('Please choose a photo or video.');return;}const invalid=chatMediaError(kind,file.size);if(invalid){setError(invalid);return;}
    const duration=kind==='video'?await readVideoSeconds(file):0;if(kind==='video' && !(duration && duration>0)){setError('This video could not be read. Choose another video.');return;}
    const value:MediaDraft={id:crypto.randomUUID(),file,kind,duration:duration??0};setDraft(value);void send(value); };
  return <><input ref={input} type="file" accept={`${PHOTO_ACCEPT},${VIDEO_ACCEPT}`} hidden onChange={e=>{const file=e.target.files?.[0];e.target.value='';void pick(file);}} />
    <Button type="button" size="icon" variant="secondary" aria-label="Attach photo or video" disabled={disabled||busy} onClick={()=>input.current?.click()}><Paperclip className="h-4 w-4" /></Button>
    {(busy||error) && <div className="absolute inset-x-0 bottom-full space-y-2 border border-border bg-card p-3 text-sm">
      {busy && <><p role="status">Uploading… {progress}%</p><progress aria-label="Attachment upload progress" value={progress} max={100} className="w-full" /></>}
      {error && <p role="alert" className="text-destructive">{error}</p>}
      {draft && !busy && error && <Button type="button" onClick={()=>void send(draft)}>Retry</Button>}
      <Button type="button" variant="outline" onClick={()=>{controller.current?.abort();if(draft)void cancelChatMedia(peer,draft.id).then(()=>{setDraft(null);setError('');}).catch(e=>setError(e instanceof Error?e.message:'Could not cancel. Please retry.'));else setError('');}}>Cancel</Button>
    </div>}
  </>;
}
