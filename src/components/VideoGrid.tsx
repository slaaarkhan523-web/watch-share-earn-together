import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { PostViewer } from '@/components/PostViewer';
import { Film } from 'lucide-react';
import { videoThumbnail } from '@/lib/playback-rules';
import { DeleteVideo } from '@/components/DeleteVideo';
import { MediaBackdrop } from '@/components/MediaBackdrop';
export type GridVideo = { id: string; title: string | null; views_count: number | null; video_url?: string | null; storage_path?: string | null; post_type?: string | null };
function GridThumbnail({ video: v }: { video: GridVideo }) {
  const box = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [url, setUrl] = useState(v.video_url ?? '');
  useEffect(() => {
    const observer = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) { setVisible(true); observer.disconnect(); } }, { rootMargin: '150px' });
    if (box.current) observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    let live = true;
    if (visible && v.storage_path) void supabase.storage.from('videos').createSignedUrl(v.storage_path, 21600).then(({ data }) => { if (live && data) setUrl(data.signedUrl); });
    return () => { live = false; };
  }, [visible, v.storage_path]);
  const thumbnail = videoThumbnail(url);
  return <div ref={box} className="relative aspect-[3/4] overflow-hidden bg-black">
    {thumbnail ? <><MediaBackdrop src={visible ? thumbnail : undefined} /><img src={thumbnail} alt={v.title ?? 'Video'} width={240} height={320} loading="lazy" className="relative h-full w-full object-contain" /></> : v.post_type === 'photo' && url ? <><MediaBackdrop src={visible ? url : undefined} /><img src={visible ? url : undefined} alt="Photo post" width={240} height={320} loading="lazy" className="relative h-full w-full object-contain" /></> : url && v.post_type !== 'text' ? <video src={visible ? `${url}${url.includes('#') ? '' : '#t=0.1'}` : undefined} muted playsInline preload="metadata" aria-label={v.title ?? 'Video thumbnail'} className="h-full w-full object-contain" /> : <div className="flex h-full items-center justify-center"><Film className="h-8 w-8 text-primary" /></div>}
  </div>;
}
export function VideoGrid({ videos, ownerId, onDeleted, query }: { videos: readonly GridVideo[]; ownerId?: string; onDeleted?: () => void; query?: string }) {
  const [opened,setOpened] = useState<string | null>(null);
  return <><div className="grid grid-cols-3 gap-2">{videos.map(v => <div key={v.id} className="relative overflow-hidden rounded-xl border border-border bg-card">
    <button type="button" onClick={() => setOpened(v.id)} aria-label={`Open ${v.title}`} className="block w-full text-left">
      <GridThumbnail video={v} />
      <div className="p-2"><p className="line-clamp-1 text-xs font-bold">{v.title}</p><p className="text-[10px] text-muted-foreground">{v.views_count ?? 0} views</p></div>
    </button>
    {ownerId && <div className="absolute right-0 top-0 rounded-lg bg-background/80"><DeleteVideo id={v.id} ownerId={ownerId} {...(onDeleted ? { onDeleted } : {})} /></div>}
  </div>)}</div>{opened && <PostViewer id={opened} onClose={() => setOpened(null)} />}</>;
}
