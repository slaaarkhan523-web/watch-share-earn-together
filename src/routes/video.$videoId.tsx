import { createFileRoute } from '@tanstack/react-router';
import { VideoFeed } from '@/components/VideoFeed';
import { BottomNav } from '@/components/BottomNav';
import { AuthModal } from '@/components/AuthModal';
export const Route = createFileRoute('/video/$videoId')({
  validateSearch: (s: Record<string, unknown>): { owner?: string; q?: string } => ({ ...(typeof s['owner'] === 'string' && /^[0-9a-f-]{36}$/i.test(s['owner']) ? { owner: s['owner'] } : {}), ...(typeof s['q'] === 'string' ? { q: s['q'] } : {}) }),
  head: () => ({ meta: [{ title: 'Video — Sidoo' }, { name: 'description', content: 'Watch short videos and connect with their creators on Sidoo.' }, { property: 'og:title', content: 'Video — Sidoo' }, { property: 'og:description', content: 'Watch short videos and connect with their creators on Sidoo.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] }),
  component: Player,
});
function Player() {
  const { videoId } = Route.useParams(); const { owner, q } = Route.useSearch();
  return <div className="mx-auto max-w-lg"><VideoFeed key={`${videoId}:${owner}:${q}`} initialId={videoId} {...(owner ? { ownerId: owner } : {})} {...(q ? { query: q } : {})} /><BottomNav /><AuthModal /></div>;
}
