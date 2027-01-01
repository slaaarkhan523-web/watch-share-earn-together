import { Link } from '@tanstack/react-router';
import { Film } from 'lucide-react';
import { videoThumbnail } from '@/lib/playback-rules';
import { DeleteVideo } from '@/components/DeleteVideo';
export type GridVideo = { id: string; title: string | null; views_count: number | null; video_url?: string | null; post_type?: string | null };
export function VideoGrid({ videos, ownerId, onDeleted, query }: { videos: readonly GridVideo[]; ownerId?: string; onDeleted?: () => void; query?: string }) {
  return <div className="grid grid-cols-3 gap-2">{videos.map(v => <div key={v.id} className="relative overflow-hidden rounded-xl border border-border bg-card">
    <Link to="/video/$videoId" params={{ videoId: v.id }} search={{ ...(ownerId ? { owner: ownerId } : {}), ...(query ? { q: query } : {}) }} aria-label={`Play ${v.title}`} className="block">
      {v.video_url && videoThumbnail(v.video_url) ? <img src={videoThumbnail(v.video_url)} alt={v.title ?? 'Video'} width={240} height={320} loading="lazy" className="aspect-[3/4] w-full object-cover" /> : <div className="flex aspect-[3/4] items-center justify-center bg-secondary"><Film className="h-8 w-8 text-primary" /></div>}
      <div className="p-2"><p className="line-clamp-1 text-xs font-bold">{v.title}</p><p className="text-[10px] text-muted-foreground">{v.views_count ?? 0} views</p></div>
    </Link>
    {ownerId && <div className="absolute right-0 top-0 rounded-lg bg-background/80"><DeleteVideo id={v.id} ownerId={ownerId} {...(onDeleted ? { onDeleted } : {})} /></div>}
  </div>)}</div>;
}
