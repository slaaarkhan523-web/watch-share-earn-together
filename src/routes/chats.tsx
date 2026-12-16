import { useEffect, useRef, useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { ArrowLeft, MessageCircle, Send } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';
import { useApp } from '@/lib/app-context';
import { adUnitId, canShowAd, shouldShowInterstitial } from '@/lib/ad-rules';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BottomNav } from '@/components/BottomNav';
import { AuthModal } from '@/components/AuthModal';
import { AdMobBanner, AdMobInterstitialModal } from '@/components/AdMobComponents';
import { ReportBlockButtons, useBlockedIds } from '@/components/SafetyActions';

export const Route = createFileRoute('/chats')({
  head: () => ({ meta: [
    { title: 'Chats — Sidoo' }, { name: 'description', content: 'Private conversations with Sidoo creators and friends.' },
    { property: 'og:title', content: 'Chats — Sidoo' }, { property: 'og:description', content: 'Private conversations with Sidoo creators and friends.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
  ] }), component: ChatsPage,
});
function ChatsPage() {
  const { user, setAuthModalOpen, appSettings, isVip } = useApp();
  const [people, setPeople] = useState<{ id: string; username: string; display_name: string }[]>([]);
  const [messages, setMessages] = useState<Tables<'messages'>[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [sending, setSending] = useState(false);
  const [adOpen, setAdOpen] = useState(false);
  const opens = useRef(0);
  const blocked = useBlockedIds();
  const loadMessages = async () => {
    if (!user) { setMessages([]); return; }
    const { data, error } = await supabase.from('messages').select('*').or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`).order('created_at', { ascending: false }).limit(200);
    if (error) { toast.error('Messages could not be loaded'); return; }
    setMessages(data ?? []);
  };
  useEffect(() => {
    setSelected(null);
    void loadMessages();
    if (!user) { setPeople([]); return; }
    void supabase
      .from('profiles_public')
      .select('id,username,display_name')
      .neq('id', user.id)
      .order('username')
      .limit(100)
      .then(({ data }) =>
        setPeople(
          (data ?? []).flatMap((p) =>
            p.id ? [{ id: p.id, username: p.username ?? '', display_name: p.display_name ?? '' }] : [],
          ),
        ),
      );
  }, [user?.id]);
  const openChat = (id: string) => {
    setSelected(id); opens.current += 1;
    if (canShowAd(appSettings, isVip, 'interstitial') && adUnitId(appSettings, 'interstitial') && shouldShowInterstitial(opens.current, appSettings?.chat_ad_interval ?? 5)) setAdOpen(true);
  };
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selected || !text.trim() || sending) return;
    setSending(true);
    try {
      const { error } = await supabase.from('messages').insert({ sender_id: user.id, recipient_id: selected, content: text.trim() });
      if (error) throw error;
      setText(''); await loadMessages();
    } catch { toast.error('Message could not be sent'); } finally { setSending(false); }
  };
  const visiblePeople = people.filter(p => !blocked.has(p.id));
  const recipient = visiblePeople.find(p => p.id === selected);
  useEffect(() => { if (selected && blocked.has(selected)) setSelected(null); }, [blocked, selected]);
  const thread = messages.filter(m => m.sender_id === selected || m.recipient_id === selected).reverse();
  return <main className="mx-auto min-h-screen max-w-lg bg-background px-4 pb-40 pt-5">
    <header className="flex items-center gap-2">{selected && <Button size="icon" variant="ghost" aria-label="Back to chats" onClick={() => setSelected(null)}><ArrowLeft /></Button>}<h1 className="text-2xl font-bold text-foreground">{selected ? recipient?.display_name || recipient?.username || 'Conversation' : 'Sidoo Chats'}</h1><div className="ml-auto flex items-center gap-1">{recipient && <ReportBlockButtons userId={recipient.id} username={recipient.username} />}<Button variant="ghost" onClick={() => void loadMessages()}>Refresh</Button></div></header>
    {!user ? <Button className="mt-6 w-full" onClick={() => setAuthModalOpen(true)}>Sign in to chat</Button> : selected ? <>
      <div className="my-5 flex min-h-72 flex-col gap-3">{thread.length === 0 && <p className="text-sm text-muted-foreground">No messages yet.</p>}{thread.map(m => <div key={m.id} className={`max-w-[85%] rounded-lg p-3 text-sm ${m.sender_id === user.id ? 'self-end bg-primary text-primary-foreground' : 'self-start bg-secondary text-foreground'}`}><p className="whitespace-pre-wrap break-words">{m.content}</p><time className="mt-1 block text-[10px] opacity-70">{new Date(m.created_at).toLocaleString()}</time></div>)}</div>
      <form onSubmit={send} className="flex gap-2"><Input aria-label="Message" placeholder="Message" value={text} maxLength={2000} onChange={e => setText(e.target.value)} /><Button type="submit" size="icon" disabled={sending || !text.trim()} aria-label="Send message"><Send className="h-4 w-4" /></Button></form>
    </> : <><Input className="mt-4" aria-label="Search people" placeholder="Search people" value={search} onChange={e => setSearch(e.target.value)} /><div className="mt-4 divide-y divide-border">{visiblePeople.filter(p => `${p.display_name} ${p.username}`.toLowerCase().includes(search.toLowerCase())).map(p => <Button key={p.id} variant="ghost" className="h-auto w-full justify-start gap-3 rounded-none py-4 text-left" onClick={() => openChat(p.id)}><MessageCircle className="h-5 w-5 text-primary" /><span><span className="block font-semibold">{p.display_name || p.username}</span><span className="block text-xs text-muted-foreground">@{p.username}</span></span></Button>)}{visiblePeople.length === 0 && <p className="py-6 text-sm text-muted-foreground">No conversations yet.</p>}</div></>}
    <div className="fixed inset-x-0 bottom-16 z-30 mx-auto max-w-lg px-2 pb-1"><AdMobBanner placement="Chat List" /></div>
    <AdMobInterstitialModal open={adOpen} onClose={() => setAdOpen(false)} /><BottomNav /><AuthModal />
  </main>;
}
