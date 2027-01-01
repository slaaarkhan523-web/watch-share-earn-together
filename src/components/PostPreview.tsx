import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useApp } from '@/lib/app-context';
import { PostThumbnail } from '@/components/PostThumbnail';
import { PostViewer } from '@/components/PostViewer';
export function PostPreview({id}:{id:string}){
  const {user}=useApp();const [open,setOpen]=useState(false);
  const query=useQuery({queryKey:['post-preview',id,user?.id],queryFn:async()=>{const {data,error}=await supabase.from('discovery_videos').select('title,video_url,storage_path,post_type,thumbnail_url').eq('id',id).maybeSingle();if(error)throw new Error(error.message);return data;}});
  return <>{query.data&&<button type="button" aria-label={`Open ${query.data.title}`} onClick={()=>setOpen(true)} className="relative mt-2 block h-20 w-16 overflow-hidden rounded-lg bg-black"><PostThumbnail post={query.data}/></button>}{open&&<PostViewer id={id} onClose={()=>setOpen(false)}/>}</>;
}
