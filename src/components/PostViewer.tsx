import { useState } from 'react';
import { useQuery,useQueryClient } from '@tanstack/react-query';
import { Heart,MessageCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useApp } from '@/lib/app-context';
import { MediaViewer } from '@/components/MediaViewer';
import { ProfileLink } from '@/components/ProfileLink';
import { UserAvatar } from '@/components/UserAvatar';
import { CommentsSheet } from '@/components/CommentsSheet';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
export function PostViewer({ id,onClose }:{ id:string;onClose:()=>void }){
  const {user,setAuthModalOpen}=useApp();const client=useQueryClient();const [comments,setComments]=useState(false);const [busy,setBusy]=useState(false);
  const q=useQuery({queryKey:['viewer-post',id,user?.id],queryFn:async()=>{
    const {data:post,error}=await supabase.from('discovery_videos').select('id,user_id,title,post_type,video_url,storage_path,likes_count,comments_count,thumbnail_url').eq('id',id).single();
    if(error||!post?.user_id)throw new Error('This post could not load.');
    const [{data:owner},{data:like}]=await Promise.all([supabase.from('profiles_public').select('id,display_name,username,avatar_url').eq('id',post.user_id).single(),user?supabase.from('video_likes').select('id').eq('video_id',id).eq('user_id',user.id).maybeSingle():Promise.resolve({data:null})]);
    let url=post.video_url??'';if(post.storage_path){const {data,error:storageError}=await supabase.storage.from('videos').createSignedUrl(post.storage_path,21600);if(storageError||!data)throw new Error('This post could not load.');url=data.signedUrl;}
    return {post,owner,liked:Boolean(like),url};
  }});
  if(!q.data)return <MediaViewer initialId={id} items={[{id,kind:'text',text:q.isError?'This post could not load.':'Loading post…',footer:<div>{q.isError&&<Button onClick={()=>void q.refetch()}>Retry</Button>}</div>}]} onClose={onClose}/>;
  const {post,owner,liked,url}=q.data;const name=owner?.display_name||owner?.username||'Sidoo';
  const like=async()=>{if(!user){setAuthModalOpen(true);return;}setBusy(true);try{const result=liked?await supabase.from('video_likes').delete().eq('video_id',id).eq('user_id',user.id):await supabase.from('video_likes').insert({video_id:id,user_id:user.id});if(result.error)throw new Error(result.error.message);await client.invalidateQueries({queryKey:['viewer-post',id]});}catch(e){toast.error(e instanceof Error?e.message:'Could not like post.');}finally{setBusy(false);}};
  return <><MediaViewer initialId={id} items={[{id,kind:post.post_type==='photo'?'photo':post.post_type==='text'?'text':'video',url,thumbnailUrl:post.thumbnail_url,text:post.title??'',footer:<div className="flex items-center gap-3"><ProfileLink userId={post.user_id!} name={name}><UserAvatar name={name} url={owner?.avatar_url??null} size="sm"/></ProfileLink><ProfileLink userId={post.user_id!} name={name}><span>{name}</span></ProfileLink><Button aria-label={liked?'Unlike post':'Like post'} variant="ghost" disabled={busy} onClick={()=>void like()}><Heart className={liked?'fill-primary text-primary':''}/>{post.likes_count??0}</Button><Button aria-label="Post comments" variant="ghost" onClick={()=>setComments(true)}><MessageCircle/>{post.comments_count??0}</Button>{comments&&<CommentsSheet videoId={id} videoOwnerId={post.user_id!} onClose={()=>setComments(false)} onCount={()=>void q.refetch()}/>}</div>}]} onClose={onClose}/></>;
}
