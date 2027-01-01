import { supabase } from '@/integrations/supabase/client';
import { useEffect, useRef, useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import type { ChatPerson } from '@/lib/chat-client';
import { useApp } from '@/lib/app-context';
import { adUnitId, canShowAd, shouldShowInterstitial } from '@/lib/ad-rules';
import { Button } from '@/components/ui/button';
import { BottomNav } from '@/components/BottomNav';
import { AuthModal } from '@/components/AuthModal';
import { AdMobBanner, AdMobInterstitialModal } from '@/components/AdMobComponents';
import { useBlockedIds } from '@/components/SafetyActions';
import { ChatList } from '@/components/chat/ChatList';
import { ChatThread } from '@/components/chat/ChatThread';

export const Route = createFileRoute('/chats')({
  validateSearch: (s: Record<string, unknown>): { peer?: string } => typeof s['peer'] === 'string' ? { peer: s['peer'] } : {},
  head: () => ({ meta: [
    { title: 'Chats — Sidoo' }, { name: 'description', content: 'Private conversations with Sidoo creators and friends.' },
    { property: 'og:title', content: 'Chats — Sidoo' }, { property: 'og:description', content: 'Private conversations with Sidoo creators and friends.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
  ] }), component: ChatsPage,
});
function ChatsPage() {
  const { user, setAuthModalOpen, appSettings, isVip } = useApp();
  const { peer } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [selected, setSelected] = useState<ChatPerson | null>(null);
  const [adOpen, setAdOpen] = useState(false);
  const opens = useRef(0);
  const blocked = useBlockedIds();
  const me = user?.id;
  useEffect(() => {
    setSelected(null);
    if (!me || !peer || !/^[0-9a-f-]{36}$/i.test(peer)) return;
    let live = true;
    void supabase.from('profiles_public').select('id,display_name,username,avatar_url').eq('id', peer).maybeSingle().then(({ data }) => { if (live && data?.id) setSelected({ id: data.id, display_name: data.display_name ?? '', username: data.username ?? '', avatar_url: data.avatar_url }); });
    return () => { live = false; };
  }, [me, peer]);
  useEffect(() => { if (selected && blocked.has(selected.id)) setSelected(null); }, [blocked, selected]);
  const openChat = (person: ChatPerson) => {
    setSelected(person); void navigate({ search: { peer: person.id } }); opens.current += 1;
    if (canShowAd(appSettings, isVip, 'interstitial') && adUnitId(appSettings, 'interstitial') && shouldShowInterstitial(opens.current, appSettings?.chat_ad_interval ?? 5)) setAdOpen(true);
  };
  return <main className="mx-auto min-h-screen max-w-lg bg-background px-4 pb-40 pt-5">
    {me && selected ? <ChatThread key={selected.id} me={me} peer={selected} onBack={() => { setSelected(null); void navigate({ search: {}, replace: true }); }} /> : <>
      <header className="flex items-center gap-2"><h1 className="text-2xl font-bold text-foreground">Sidoo Chats</h1></header>
      {me ? <ChatList me={me} blocked={blocked} onOpen={openChat} /> : <Button className="mt-6 w-full" onClick={() => setAuthModalOpen(true)}>Sign in to chat</Button>}
    </>}
    <div className="fixed inset-x-0 bottom-16 z-30 mx-auto max-w-lg px-2 pb-1"><AdMobBanner placement="Chat List" /></div>
    <AdMobInterstitialModal open={adOpen} onClose={() => setAdOpen(false)} /><BottomNav /><AuthModal />
  </main>;
}
