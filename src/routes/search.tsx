import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { Search as SearchIcon } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useApp } from '@/lib/app-context';
import { setFollow } from '@/lib/social-client';
import { safePeopleSearch } from '@/lib/search-rules';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { AdMobBanner } from '@/components/AdMobComponents';
import { BottomNav } from '@/components/BottomNav';
import { ReportBlockButtons, useBlockedIds } from '@/components/SafetyActions';
import { AuthModal } from '@/components/AuthModal';
import { UserAvatar } from '@/components/UserAvatar';
import { ProfileLink } from '@/components/ProfileLink';
import { VideoGrid } from '@/components/VideoGrid';
export const Route = createFileRoute('/search')({
  validateSearch: (s: Record<string, unknown>): { q?: string; tab?: string } => ({ ...(typeof s['q'] === 'string' ? { q: s['q'] } : {}), ...(typeof s['tab'] === 'string' ? { tab: s['tab'] } : {}) }),
  head: () => ({ meta: [{ title: 'Search — Sidoo' }, { name: 'description', content: 'Search Sidoo users, videos, captions and hashtags.' }, { property: 'og:title', content: 'Search — Sidoo' }, { property: 'og:description', content: 'Search Sidoo users, videos, captions and hashtags.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] }),
  component: SearchPage,
});
function SearchPage() {
  const { q = '', tab = 'users' } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { user, setAuthModalOpen, refreshProfile } = useApp();
  const client = useQueryClient();
  const blocked = useBlockedIds();
  const [busy, setBusy] = useState<string | null>(null);

  const usersTab = tab !== 'videos';
  const results = useInfiniteQuery({
    queryKey: ['social-search', q, user?.id],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      let usersQuery = supabase.from('profiles_public').select('id,username,display_name,avatar_url').order('display_name').order('id').range(pageParam, pageParam + 29);
      const safe = safePeopleSearch(q);
      if (safe) usersQuery = usersQuery.or(`username.ilike.%${safe}%,display_name.ilike.%${safe}%`);
      const [people, clips] = await Promise.all([usersQuery, supabase.rpc('search_social_videos', { p_query: q.trim().slice(0, 100), p_offset: pageParam, p_limit: 30 })]);
      if (people.error) throw new Error(people.error.message);
      if (clips.error) throw new Error(clips.error.message);
      const ids = (people.data ?? []).flatMap(p => p.id ? [p.id] : []);
      const { data: follows, error } = user && ids.length ? await supabase.from('follows').select('following_id').eq('follower_id', user.id).in('following_id', ids) : { data: [], error: null };
      if (error) throw new Error(error.message);
      return { users: people.data ?? [], videos: clips.data ?? [], followed: new Set((follows ?? []).map(f => f.following_id)) };
    },
    getNextPageParam: (last, pages) => last.users.length === 30 || last.videos.length === 30 ? pages.reduce((n, p) => n + Math.max(p.users.length, p.videos.length), 0) : undefined,
  });
  const toggle = async (id: string) => {
    if (!user) { setAuthModalOpen(true); return; }
    setBusy(id);
    try { await setFollow(user.id, id, !followedIds.has(id)); await Promise.all([results.refetch(), refreshProfile(), client.invalidateQueries({ queryKey: ['user-profile'] })]); }
    catch (cause) { toast.error(cause instanceof Error ? cause.message : 'Could not update follow'); }
    finally { setBusy(null); }
  };
  const followedIds = new Set(results.data?.pages.flatMap(p => [...p.followed]) ?? []);
  const people = [...new Map((results.data?.pages.flatMap(p => p.users) ?? []).filter(p => p.id && !blocked.has(p.id)).map(p => [p.id, p])).values()];
  const videos = [...new Map((results.data?.pages.flatMap(p => p.videos) ?? []).map(p => [p.id, p])).values()];
  return <div className="mx-auto min-h-screen max-w-lg bg-background px-4 pb-24 pt-4">
    <div className="relative"><SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input aria-label="Search" value={q} onChange={e => { void navigate({ search: { q: e.target.value, tab }, replace: true }); }} placeholder="Search" className="pl-9" /></div>
    <div role="tablist" aria-label="Search results" className="mt-4 flex gap-2">{['users', 'videos'].map(key => <button key={key} type="button" role="tab" aria-selected={usersTab === (key === 'users')} onClick={() => void navigate({ search: { q, tab: key }, replace: true })} className={`flex-1 rounded-lg py-2 text-xs font-bold capitalize ${usersTab === (key === 'users') ? 'bg-sidoo-gradient text-primary-foreground' : 'bg-secondary text-muted-foreground'}`}>{key === 'users' ? 'Users' : 'Videos'}</button>)}</div>
    <div className="mt-4 space-y-2">
      {results.isPending ? <p className="py-6 text-center text-sm text-muted-foreground">Searching…</p> : results.isError ? <div role="alert"><p>Search could not be loaded.</p><Button onClick={() => void results.refetch()}>Retry</Button></div> : (usersTab ? people.length === 0 : videos.length === 0) ? <p className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">No results found</p> : usersTab ? people.map(p => {
        if (!p.id) return null;
        const name = p.display_name || p.username || 'Sidoo user'; const followed = followedIds.has(p.id);
        return <div key={p.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl border border-border bg-card p-3">
          <ProfileLink userId={p.id} name={name} className="flex min-w-0 items-center gap-3"><UserAvatar name={name} url={p.avatar_url} /><span className="min-w-0"><span className="block truncate text-sm font-bold">{name}</span><span className="block truncate text-xs text-muted-foreground">@{p.username}</span></span></ProfileLink>
          <div className="flex items-center">{p.id !== user?.id && <Button size="sm" variant={followed ? 'secondary' : 'default'} disabled={busy === p.id} onClick={() => void toggle(p.id!)}>{followed ? 'Unfollow' : 'Follow'}</Button>}<ReportBlockButtons userId={p.id} username={p.username ?? ''} /></div>
        </div>;
      }) : <VideoGrid videos={videos} query={q} />}
      {results.hasNextPage && <Button variant="outline" disabled={results.isFetchingNextPage} onClick={() => void results.fetchNextPage()}>{results.isFetchingNextPage ? 'Loading…' : 'Load more'}</Button>}
    </div>
    <div className="mt-6"><AdMobBanner placement="Search" /></div><BottomNav /><AuthModal />
  </div>;
}
