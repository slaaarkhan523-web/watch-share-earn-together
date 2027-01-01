import { videoThumbnail } from '@/lib/playback-rules';
export const THUMBNAIL_WIDTH = 360;
export const SAVED_PAGE = 15;
export function thumbnailTime(duration: number) { return Number.isFinite(duration) && duration > 0 ? Math.min(1, duration / 2) : 1; }
export function thumbnailSource(kind: string | null | undefined, url: string, saved?: string | null) { return kind === 'photo' ? url : saved || videoThumbnail(url); }
/** Browser-only frame extraction, near one second rather than a black opening frame. */
export function captureThumbnail(src: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    let finished = false;
    let hls:{destroy:()=>void}|undefined;
    const finish = (blob?: Blob | null, error?: unknown) => { if (finished) return; finished = true; clearTimeout(timer); hls?.destroy(); video.pause(); video.removeAttribute('src'); video.load(); if (blob) resolve(blob); else reject(error instanceof Error ? error : new Error('Thumbnail could not be created. Tap Retry.')); };
    const timer = setTimeout(() => finish(), 20000);
    video.crossOrigin = 'anonymous'; video.muted = true; video.playsInline = true; video.preload = 'auto';
    video.onloadedmetadata = () => { video.currentTime = thumbnailTime(video.duration); };
    const draw = () => { try { const canvas = document.createElement('canvas'); canvas.width = Math.min(THUMBNAIL_WIDTH, video.videoWidth); canvas.height = Math.max(1, Math.round(canvas.width * video.videoHeight / video.videoWidth)); if(canvas.height>640){canvas.width=Math.max(1,Math.round(canvas.width*640/canvas.height));canvas.height=640;} const context = canvas.getContext('2d'); if (!context || !canvas.width) { finish(); return; } context.drawImage(video, 0, 0, canvas.width, canvas.height); canvas.toBlob(blob => finish(blob), 'image/jpeg', 0.7); } catch (error) { finish(null,error); } };
    video.onseeked=()=>{
      // Seeking can fire before the decoder has presented the selected frame.
      const target=thumbnailTime(video.duration);
      if(video.requestVideoFrameCallback){const presented=(_now:number,metadata:VideoFrameCallbackMetadata)=>{if(finished)return;if(metadata.mediaTime>=target-0.08){video.pause();draw();}else video.requestVideoFrameCallback(presented);};video.requestVideoFrameCallback(presented);void video.play().catch(()=>draw());}
      else requestAnimationFrame(()=>requestAnimationFrame(draw));
    };
    video.onerror = () => finish();
    if(/\.m3u8(?:\?|$)/i.test(src)&&!video.canPlayType('application/vnd.apple.mpegurl'))void import('hls.js').then(({default:Hls})=>{if(finished)return;if(!Hls.isSupported()){finish();return;}const instance=new Hls({maxBufferLength:3,maxMaxBufferLength:3});hls=instance;instance.on(Hls.Events.ERROR,(_event,data)=>{if(data.fatal)finish();});instance.loadSource(src);instance.attachMedia(video);}).catch(()=>finish());
    else video.src = src;
  });
}
// Only finished frames are cached. At most two old files are decoded at once on the phone.
const frames = new Map<string,string>();
let active = 0;
const waiting: Array<() => void> = [];
export async function legacyThumbnail(src: string) {
  const cached = frames.get(src); if (cached) return cached;
  if (active >= 2) await new Promise<void>(resolve => waiting.push(resolve)); else active++;
  try { const cached = frames.get(src); if(cached) return cached; const blob = await captureThumbnail(src); const url = URL.createObjectURL(blob); if(frames.size>=80){const key=frames.keys().next().value;if(key){const old=frames.get(key);if(old)URL.revokeObjectURL(old);frames.delete(key);}} frames.set(src,url); return url; }
  finally { const next=waiting.shift(); if(next)next();else active--; }
}
export async function saveUploadThumbnail(file:File,id:string,kind:'post'|'chat',token:string):Promise<string>{
  const local=URL.createObjectURL(file);let blob:Blob;try{blob=await captureThumbnail(local);}finally{URL.revokeObjectURL(local);}
  const origin=import.meta.env.DEV?'':'https://sidoo.app';
  const response=await fetch(`${origin}/api/public/thumbnail?id=${id}&kind=${kind}`,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'image/jpeg'},body:blob});
  const reply=await response.json() as {url?:string;error?:string};if(!response.ok||!reply.url)throw new Error(reply.error||`Thumbnail upload failed (HTTP ${response.status}). Tap Retry.`);return reply.url;
}
