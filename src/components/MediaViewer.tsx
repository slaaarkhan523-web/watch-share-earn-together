import { useEffect,useRef,useState,type ReactNode } from 'react';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { ChevronLeft,ChevronRight } from 'lucide-react';
import { Dialog,DialogContent,DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FeedPlayback } from '@/components/FeedPlayback';
import { PostThumbnail } from "@/components/PostThumbnail";
import { MediaBackdrop } from '@/components/MediaBackdrop';
import { adjacentMedia,zoomScale } from '@/lib/media-viewer-rules';
export type ViewerItem={ id:string;kind:'photo'|'video'|'text';url?:string;thumbnailUrl?:string|null;resolveUrl?:()=>Promise<string|null>;text?:string;position?:number;footer?:ReactNode };
export function MediaViewer({ items,initialId,onClose,onPosition }:{ items:ViewerItem[];initialId:string;onClose:()=>void;onPosition?:(id:string,time:number)=>void }) {
  const [index,setIndex]=useState(Math.max(0,items.findIndex(item=>item.id===initialId)));const item=items[index];
  const close=useRef(onClose);close.current=onClose;const closed=useRef(false);
  const leave=()=>{if(closed.current)return;closed.current=true;if(window.history.state?.['sidooMedia'])window.history.back();close.current();};
  useEffect(()=>{
    const originalScroll=window.scrollY;
    window.history.pushState({...window.history.state,sidooMedia:true},'');
    const back=()=>{if(!closed.current){closed.current=true;close.current();}};
    window.addEventListener('popstate',back);
    let handle:{remove:()=>Promise<void>}|undefined;let live=true;
    if(Capacitor.isNativePlatform())void App.addListener('backButton',()=>{if(window.history.state?.['sidooMedia'])window.history.back();else back();}).then(h=>{if(live)handle=h;else void h.remove();}).catch(()=>{});
    return()=>{live=false;window.removeEventListener('popstate',back);void handle?.remove();requestAnimationFrame(()=>window.scrollTo({top:originalScroll,behavior:'instant'}));};
  },[]);
  const swipe=useRef<{x:number;y:number}|null>(null);
  if(!item)return null;
  const change=(delta:number)=>setIndex(i=>adjacentMedia(i,delta,items.length));
  return <Dialog open onOpenChange={open=>{if(!open)leave();}}><DialogContent aria-describedby={undefined} className="fixed inset-0 left-0 top-0 flex h-[100dvh] w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 bg-background p-0 sm:rounded-none" onKeyDown={e=>{if(e.key==='ArrowRight')change(1);if(e.key==='ArrowLeft')change(-1);}}>
    <DialogTitle className="sr-only">Full screen post or attachment</DialogTitle>
    <div className="relative min-h-0 flex-1" onTouchStart={e=>{if(e.touches.length===1){const t=e.touches[0];if(t)swipe.current={x:t.clientX,y:t.clientY};}else swipe.current=null;}} onTouchEnd={e=>{const start=swipe.current;swipe.current=null;const t=e.changedTouches[0];if(start&&t){const dx=t.clientX-start.x,dy=t.clientY-start.y;if(Math.abs(dx)>90&&Math.abs(dx)>Math.abs(dy)*2)change(dx<0?1:-1);}}}>
      <ViewerContent key={item.id} item={item} onPosition={time=>onPosition?.(item.id,time)} />
    </div>
    {items.length>1 && <div className="absolute left-2 right-2 top-14 flex justify-between pointer-events-none"><Button className="pointer-events-auto" size="icon" variant="secondary" aria-label="Previous attachment" disabled={index===0} onClick={()=>change(-1)}><ChevronLeft /></Button><Button className="pointer-events-auto" size="icon" variant="secondary" aria-label="Next attachment" disabled={index===items.length-1} onClick={()=>change(1)}><ChevronRight /></Button></div>}
    {item.footer && <div className="shrink-0 border-t border-border bg-background p-3">{item.footer}</div>}
  </DialogContent></Dialog>;
}
function ViewerContent({item,onPosition}:{item:ViewerItem;onPosition:(time:number)=>void}){
  const [url,setUrl]=useState(item.url);const [failed,setFailed]=useState(false);const [attempt,setAttempt]=useState(0);
  const position=useRef(item.position??0);
  useEffect(()=>{setUrl(item.url);if(item.kind!=="text"&&!item.url&&!item.resolveUrl)setFailed(true);},[item.url,item.kind,item.resolveUrl]);
  useEffect(()=>{let live=true;if(item.resolveUrl)void item.resolveUrl().then(value=>{if(live){if(value)setUrl(value);else setFailed(true);}}).catch(()=>{if(live)setFailed(true);});return()=>{live=false;};},[item,attempt]);
  if(failed)return <div className="relative h-full w-full">{url&&<PostThumbnail post={{video_url:url,post_type:item.kind,thumbnail_url:item.thumbnailUrl??null}} fit="contain"/>}<div className="absolute inset-x-0 top-24 flex flex-col items-center gap-2"><p role="alert" className="text-xs">This {item.kind} could not load.</p><Button size="sm" variant="secondary" onClick={()=>{setFailed(false);setAttempt(n=>n+1);}}>Retry</Button></div></div>;
  if(item.kind==='text')return <div className="flex h-full items-center justify-center overflow-auto px-6 py-20"><p className="whitespace-pre-wrap break-words text-xl">{item.text}</p></div>;
  if(!url)return <p role="status" className="p-6">Loading attachment…</p>;
  if(item.kind==='photo')return <ZoomPhoto key={`${url}:${attempt}`} url={url} onError={()=>setFailed(true)} />;
  return <FeedPlayback key={`${url}:${attempt}`} index={0} active fullScreen src={url} thumbnailUrl={item.thumbnailUrl??null} preload="auto" onLoadedMetadata={e=>{if(position.current<e.currentTarget.duration)e.currentTarget.currentTime=position.current;void e.currentTarget.play().catch(()=>{});}} onTimeUpdate={e=>{position.current=e.currentTarget.currentTime;onPosition(position.current);}} onPause={e=>onPosition(e.currentTarget.currentTime)} onStreamFailed={()=>setFailed(true)} onError={()=>setFailed(true)} />;
}
function ZoomPhoto({url,onError}:{url:string;onError:()=>void}){
  const [transform,setTransform]=useState({scale:1,x:0,y:0});const current=useRef(transform);current.current=transform;
  const points=useRef(new Map<number,{x:number;y:number}>());const last=useRef({distance:0,x:0,y:0});const tap=useRef(0);const touchInput=useRef(false);const origin=useRef({x:0,y:0});
  return <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-black" style={{touchAction:'none'}} onTouchStart={e=>{if(current.current.scale>1||e.touches.length>1)e.stopPropagation();}} onTouchEnd={e=>{if(current.current.scale>1)e.stopPropagation();}} onDoubleClick={()=>{if(!touchInput.current)setTransform(t=>({scale:t.scale>1?1:2,x:0,y:0}));}}
    onPointerDown={e=>{touchInput.current=e.pointerType==='touch';origin.current={x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);points.current.set(e.pointerId,{x:e.clientX,y:e.clientY});const p=[...points.current.values()];const a=p[0],b=p[1];last.current={distance:a&&b?Math.hypot(a.x-b.x,a.y-b.y):0,x:e.clientX,y:e.clientY};}}
    onPointerMove={e=>{if(!points.current.has(e.pointerId))return;points.current.set(e.pointerId,{x:e.clientX,y:e.clientY});const p=[...points.current.values()],a=p[0],b=p[1];if(a&&b){const distance=Math.hypot(a.x-b.x,a.y-b.y);if(last.current.distance)setTransform(t=>({...t,scale:zoomScale(t.scale*distance/last.current.distance)}));last.current.distance=distance;}else if(current.current.scale>1){const dx=e.clientX-last.current.x,dy=e.clientY-last.current.y;setTransform(t=>({...t,x:t.x+dx,y:t.y+dy}));}last.current.x=e.clientX;last.current.y=e.clientY;}}
    onPointerUp={e=>{const wasSingle=points.current.size===1;points.current.delete(e.pointerId);if(wasSingle&&e.pointerType==='touch'&&Math.hypot(e.clientX-origin.current.x,e.clientY-origin.current.y)<12){const now=Date.now();if(now-tap.current<300){setTransform(t=>({scale:t.scale>1?1:2,x:0,y:0}));tap.current=0;}else tap.current=now;}}} onPointerCancel={e=>{points.current.delete(e.pointerId);}} onWheel={e=>{if(e.ctrlKey){e.preventDefault();setTransform(t=>({...t,scale:zoomScale(t.scale*Math.exp(-e.deltaY*0.002))}));}}}>
    <MediaBackdrop src={url} />
    <img src={url} alt="Full screen photo" width={1920} height={1920} draggable={false} onError={onError} className="relative max-h-full w-full select-none object-contain" style={{transform:`translate(${transform.x}px,${transform.y}px) scale(${transform.scale})`}} />
  </div>;
}
