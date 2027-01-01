import { useEffect,useRef } from 'react';
import { useInfiniteQuery,useQuery,useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useApp } from '@/lib/app-context';
import { VideoGrid } from '@/components/VideoGrid';
import { Button } from '@/components/ui/button';
import { SAVED_PAGE } from '@/lib/thumbnails';
export function PostBrowser({saved=false,ownerId,query='',onCount}:{saved?:boolean;ownerId?:string;query?:string;onCount?:(n:number)=>void}){
  const {user}=useApp();const client=useQueryClient();const sentinel=useRef<HTMLDivElement>(null);
  const results=useInfiniteQuery({queryKey:['thumbnail-posts',saved,ownerId,query,user?.id],initialPageParam:0,queryFn:async({pageParam})=>{
    if(ownerId&&ownerId===user?.id){const {data,error}=await supabase.from('videos').select('id,title,views_count,thumbnail_url,video_url,storage_path,post_type').eq('user_id',ownerId).eq('is_removed',false).order('created_at',{ascending:false}).order('id',{ascending:false}).range(pageParam,pageParam+29);if(error)throw new Error(error.message);return data??[];}
    const {data,error}=await supabase.rpc('browse_thumbnail_posts',{p_saved:saved,p_query:query.trim().slice(0,100),...(ownerId?{p_owner:ownerId}:{}),p_offset:pageParam,p_limit:saved?SAVED_PAGE:30});if(error)throw new Error(error.message);return data??[];
  },getNextPageParam:(last,pages)=>last.length>0?pages.reduce((n,p)=>n+p.length,0):undefined,enabled:!saved||Boolean(user)});
  const videos=(results.data?.pages.flat()??[]).filter((v):v is typeof v & {id:string}=>Boolean(v.id));
  useEffect(()=>{const removed=()=>{void client.invalidateQueries({queryKey:['thumbnail-posts']});void client.invalidateQueries({queryKey:['thumbnail-more']});};window.addEventListener('sidoo-video-deleted',removed);return()=>window.removeEventListener('sidoo-video-deleted',removed);},[client]);
  // Probe one row to hide Saved's More exactly at the end, including multiples of fifteen.
  const hasMore=useQuery({queryKey:['thumbnail-more',saved,ownerId,query,user?.id,videos.length],enabled:saved&&Boolean(user)&&videos.length>0&&!results.isFetching,queryFn:async()=>{const {data,error}=await supabase.rpc('browse_thumbnail_posts',{p_saved:true,p_query:query.trim().slice(0,100),p_offset:videos.length,p_limit:1});if(error)throw new Error(error.message);return (data??[]).length>0;}});
  const count=useQuery({queryKey:['thumbnail-count',ownerId,user?.id,videos.length],enabled:Boolean(ownerId&&onCount),queryFn:async()=>{if(!ownerId)return 0;const {count,error}=ownerId===user?.id?await supabase.from('videos').select('id',{count:'exact',head:true}).eq('user_id',ownerId).eq('is_removed',false):await supabase.from('discovery_videos').select('id',{count:'exact',head:true}).eq('user_id',ownerId);if(error)throw new Error(error.message);return count??0;}});
  useEffect(()=>{if(count.data!==undefined)onCount?.(count.data);},[count.data,onCount]);
  useEffect(()=>{const element=sentinel.current;if(saved||!element)return;const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)&&results.hasNextPage&&!results.isFetchingNextPage)void results.fetchNextPage();},{rootMargin:'300px'});observer.observe(element);return()=>observer.disconnect();},[saved,results.hasNextPage,results.isFetchingNextPage,results.fetchNextPage,videos.length]);
  if(saved&&!user)return <p className="p-6 text-center text-sm text-muted-foreground">Sign in to see your saved posts.</p>;
  return <>{results.isError?<div role="alert"><p>Posts could not load.</p><Button onClick={()=>void results.refetch()}>Retry</Button></div>:results.isPending?<p role="status" className="p-6 text-center">Loading posts…</p>:videos.length===0?<p className="p-6 text-center text-sm text-muted-foreground">{query?'No results found':saved?'No saved videos yet.':'No posts yet.'}</p>:<VideoGrid videos={videos} {...(ownerId?{ownerId,onDeleted:()=>void results.refetch()}: {})}/>}<div ref={sentinel}/>{saved&&hasMore.isError&&<div role="alert">More saved posts could not load.<Button size="sm" onClick={()=>void hasMore.refetch()}>Retry</Button></div>}{saved&&hasMore.data&&<Button variant="outline" disabled={results.isFetchingNextPage} onClick={()=>void results.fetchNextPage()}>More</Button>}{results.isFetchingNextPage&&<p role="status">Loading posts…</p>}</>;
}
