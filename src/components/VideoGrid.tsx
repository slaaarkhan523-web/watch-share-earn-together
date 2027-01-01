import { useEffect, useRef, useState } from 'react';
import { PostViewer } from '@/components/PostViewer';
import { DeleteVideo } from '@/components/DeleteVideo';
import { PostThumbnail } from '@/components/PostThumbnail';
export type GridVideo = { id: string; title: string | null; views_count: number | null; video_url?: string | null; storage_path?: string | null; post_type?: string | null; thumbnail_url?: string | null };
function GridThumbnail({ video: v }: { video: GridVideo }) {
  const box = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) { setVisible(true); observer.disconnect(); } }, { rootMargin: '150px' });
    if (box.current) observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  return <div ref={box} className="relative aspect-[3/4] overflow-hidden bg-black"><PostThumbnail post={v} enabled={visible} /></div>;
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
