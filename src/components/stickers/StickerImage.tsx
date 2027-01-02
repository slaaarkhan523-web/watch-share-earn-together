import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { myStickers, removeSticker, saveSticker } from '@/lib/sticker-client';
import type { Sticker } from '@/lib/sticker-rules';
export function StickerImage({sticker,onSend,collection=false,onChanged}:{sticker:Sticker;onSend:(s:Sticker)=>void;collection?:boolean;onChanged?:()=>void}) {
 const [menu,setMenu]=useState(false);const [saved,setSaved]=useState(collection);const [busy,setBusy]=useState(false);const [failed,setFailed]=useState(false);const [retry,setRetry]=useState(0);const timer=useRef<ReturnType<typeof setTimeout>|null>(null);const held=useRef(false);
 const open=async()=>{setMenu(true);try{setSaved((await myStickers()).some(s=>s.id===sticker.id));}catch(e){toast.error(e instanceof Error?e.message:'Stickers could not be loaded.');}};
 const change=async()=>{setBusy(true);try{if(saved)await removeSticker(sticker.id);else await saveSticker(sticker);setSaved(!saved);onChanged?.();}catch(e){toast.error(e instanceof Error?e.message:'Sticker could not be saved.');}finally{setBusy(false);}};
 useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current);},[]);
 const cancel=()=>{if(timer.current)clearTimeout(timer.current);timer.current=null;};
 return <><button type="button" aria-label={collection?'Send sticker':'Sticker options'} className="block rounded-lg" onContextMenu={e=>{e.preventDefault();void open();}} onPointerDown={()=>{held.current=false;if(collection)timer.current=setTimeout(()=>{held.current=true;void open();},500);}} onPointerUp={cancel} onPointerCancel={cancel} onPointerLeave={cancel} onClick={()=>{if(held.current){held.current=false;return;}if(failed)return;if(collection)onSend(sticker);else void open();}}>{failed?<span role="alert" className="text-xs text-destructive">Sticker could not load</span>:<img key={retry} src={sticker.image_url} alt="Sticker" width={192} height={192} loading="lazy" onError={()=>setFailed(true)} className={collection?'aspect-square h-full w-full object-contain':'h-44 w-44 object-contain'}/>}</button>{failed&&<Button type="button" variant="outline" size="sm" onClick={()=>{setFailed(false);setRetry(n=>n+1);}}>Retry image</Button>}
 <Dialog open={menu} onOpenChange={setMenu}><DialogContent className="w-[calc(100%-2rem)] rounded-xl"><DialogTitle>Sticker</DialogTitle><DialogDescription>{saved?'Already in your stickers':'Save this shared sticker to your collection.'}</DialogDescription><Button type="button" disabled={busy} variant="outline" onClick={()=>void change()}>{saved?'Remove from my stickers':'Add to my stickers'}</Button><Button type="button" onClick={()=>{setMenu(false);onSend(sticker);}}>Send</Button></DialogContent></Dialog></>;
}
