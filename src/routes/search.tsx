import { useRef } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { Search as SearchIcon } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { AdMobBanner } from '@/components/AdMobComponents';
import { BottomNav } from '@/components/BottomNav';
import { AuthModal } from '@/components/AuthModal';
import { PostBrowser } from '@/components/PostBrowser';
export const Route = createFileRoute('/search')({
  validateSearch: (s: Record<string, unknown>): { q?: string; tab?: string } => ({ ...(typeof s['q'] === 'string' ? { q: s['q'] } : {}), ...(typeof s['tab'] === 'string' ? { tab: s['tab'] } : {}) }),
  head: () => ({ meta: [{ title: 'Search — Sidoo' }, { name: 'description', content: 'Discover trending posts and search your saved posts on Sidoo.' }, { property: 'og:title', content: 'Search — Sidoo' }, { property: 'og:description', content: 'Discover trending posts and search your saved posts on Sidoo.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] }),
  component: SearchPage,
});
function SearchPage() {
  const { q = '', tab = 'trending' } = Route.useSearch();
  const navigate = Route.useNavigate();const saved=tab==='saved';const start=useRef<{x:number;y:number}|null>(null);
  const change=(tab:string)=>void navigate({search:{q,tab},replace:true});
  return <div className="mx-auto min-h-screen max-w-lg bg-background px-4 pb-24 pt-4" onTouchStart={e=>{if(!e.currentTarget.contains(e.target as Node))return;const t=e.touches[0];if(t&&e.touches.length===1)start.current={x:t.clientX,y:t.clientY};}} onTouchEnd={e=>{const t=e.changedTouches[0],p=start.current;start.current=null;if(t&&p&&Math.abs(t.clientX-p.x)>70&&Math.abs(t.clientX-p.x)>Math.abs(t.clientY-p.y)*2)change(t.clientX<p.x?'saved':'trending');}}>
    <div className="relative"><SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input aria-label="Search" value={q} onChange={e=>void navigate({search:{q:e.target.value,tab:saved?'saved':'trending'},replace:true})} placeholder="Search" className="pl-9" /></div>
    <div role="tablist" aria-label="Search results" className="mt-4 flex justify-center gap-8 border-b border-border">{['trending','saved'].map(key=><button key={key} type="button" role="tab" aria-selected={saved===(key==='saved')} onClick={()=>change(key)} className={`border-b-2 px-2 py-3 text-base font-bold ${saved===(key==='saved')?'border-primary text-foreground':'border-transparent text-muted-foreground'}`}>{key==='saved'?'Saved':'Trending'}</button>)}</div>
    <div className="mt-4"><PostBrowser key={`${tab}:${q}`} saved={saved} query={q}/></div>
    <div className="mt-6"><AdMobBanner placement="Search" /></div><BottomNav/><AuthModal/>
  </div>;
}
