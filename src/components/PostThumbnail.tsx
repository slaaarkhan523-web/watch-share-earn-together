import { useEffect,useRef,useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { legacyThumbnail,thumbnailSource } from '@/lib/thumbnails';
export type ThumbnailPost = { title?:string|null;post_type?:string|null;video_url?:string|null;storage_path?:string|null;thumbnail_url?:string|null };
export function useThumbnail(post:ThumbnailPost,enabled=true) {
  const [url,setUrl]=useState(post.video_url??'');const [fallback,setFallback]=useState(false);const [frame,setFrame]=useState<string>();const [failed,setFailed]=useState(false);const [attempt,setAttempt]=useState(0);
  const candidate=thumbnailSource(post.post_type,url,post.thumbnail_url);
  useEffect(()=>{setUrl(post.video_url??'');setFrame(undefined);setFallback(false);setFailed(false);},[post.video_url,post.storage_path,post.thumbnail_url]);
  useEffect(()=>{let live=true;if(enabled&&post.storage_path)void supabase.storage.from('videos').createSignedUrl(post.storage_path,21600).then(({data,error})=>{if(live){if(data)setUrl(data.signedUrl);else if(error)setFailed(true);}});return()=>{live=false;};},[enabled,post.storage_path,attempt]);
  useEffect(()=>{let live=true;if(enabled&&url&&post.post_type!=='photo'&&post.post_type!=='text'&&(!candidate||fallback))void legacyThumbnail(url).then(frame=>{if(live)setFrame(frame);}).catch(()=>{if(live)setFailed(true);});return()=>{live=false;};},[url,post.post_type,candidate,fallback,enabled,attempt]);
  return {src:enabled&&!failed?(frame??(fallback?undefined:candidate)):undefined,failed,onError:()=>{if(post.post_type==='photo'||frame)setFailed(true);else setFallback(true);},retry:()=>{setFailed(false);setAttempt(n=>n+1);}};
}
export function PostThumbnail({post,enabled=true,fit='cover',className='h-full w-full'}:{post:ThumbnailPost;enabled?:boolean;fit?:'cover'|'contain';className?:string}){
  const image=useThumbnail(post,enabled);
  if(post.post_type==='text')return <div className="flex h-full items-center justify-center overflow-hidden bg-secondary p-3"><p className="line-clamp-6 whitespace-pre-wrap break-words text-sm font-semibold text-foreground">{post.title}</p></div>;
  return <>{image.src&&<img src={image.src} alt={post.title|| (post.post_type==='photo'?'Photo post':'Video thumbnail')} width={360} height={480} loading="lazy" onError={image.onError} className={`${className} ${fit==='cover'?'object-cover':'object-contain'}`} />}{image.failed&&<span role="alert" className="absolute bottom-2 left-2 rounded bg-background/80 px-2 py-1 text-xs"><span role="button" tabIndex={0} onClick={e=>{e.stopPropagation();image.retry();}} onKeyDown={e=>{if(e.key==='Enter'){e.stopPropagation();image.retry();}}}>Retry</span></span>}</>;
}
