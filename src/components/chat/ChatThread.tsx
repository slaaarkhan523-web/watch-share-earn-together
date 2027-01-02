import { useEffect, useRef, useState } from "react";
import { MediaBackdrop } from "@/components/MediaBackdrop";
import { ArrowLeft, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { deleteMessage, deleteMessageForEveryone, fetchLastSeen, fetchThread, markRead, photoUrl, sendText, type ChatMessage, type ChatPerson } from "@/lib/chat-client";
import { chatListTime, chatStatus, onlineTopic, TYPING_SEND_MS, TYPING_SHOW_MS, typingTopic } from "@/lib/chat-rules";
import { Button } from "@/components/ui/button";
import { EmojiComposer } from "@/components/stickers/EmojiComposer";
import { StickerImage } from "@/components/stickers/StickerImage";
import { sendSticker } from "@/lib/sticker-client";
import type { Sticker } from "@/lib/sticker-rules";
import { ChatAttachment } from "@/components/chat/ChatAttachment";
import { MediaViewer, type ViewerItem } from "@/components/MediaViewer";
import { mediaDuration } from "@/lib/chat-media-rules";
import { ReportBlockButtons } from "@/components/SafetyActions";
import { ProfileLink } from "@/components/ProfileLink";
import { ChatAvatar } from "@/components/chat/ChatAvatar";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { ChatTicks } from "@/components/chat/ChatTicks";
import { PostThumbnail } from "@/components/PostThumbnail";
import { VoiceMessage, stopVoicePlayback } from "@/components/chat/VoiceMessage";
import { VoiceRecorder } from "@/components/chat/VoiceRecorder";
import { useApp } from "@/lib/app-context";

const clock = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

function ChatPhoto({ path, onOpen }: { path: string; onOpen: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed,setFailed] = useState(false); const [retry,setRetry] = useState(0);
  useEffect(() => { let live = true; void photoUrl(path).then(u => { if(live){if(u)setUrl(u);else setFailed(true);} }).catch(()=>{if(live)setFailed(true);}); return () => { live = false; }; }, [path,retry]);
  if(failed) return <div><p role="alert">This photo could not load.</p><Button onClick={()=>{setFailed(false);setUrl(null);setRetry(n=>n+1);}}>Retry</Button></div>;
  return url ? <button type="button" aria-label="Open photo attachment" onClick={onOpen} className="relative block h-56 w-56 overflow-hidden rounded-lg bg-black"><MediaBackdrop src={url} /><img src={url} alt="Photo" width={224} height={224} onError={()=>setFailed(true)} className="relative h-full w-full object-contain" /></button> : <p role="status" className="h-56 w-56 rounded-lg bg-muted p-3">Loading photo…</p>;
}

/** One open conversation: live messages, ticks, photos, typing and online status. */
export function ChatThread({ me, peer, onBack }: { me: string; peer: ChatPerson; onBack: () => void }) {
  const { profile } = useApp();
  const myPerson: ChatPerson = { id: me, username: profile?.username ?? "", display_name: profile?.display_name ?? "You", avatar_url: profile?.avatar_url ?? null };
  useEffect(() => () => stopVoicePlayback(), []);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [text, setText] = useState("");
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [mediaBusy, setMediaBusy] = useState(false);
  const [viewerId, setViewerId] = useState<string | null>(null);
  const mediaPositions = useRef(new Map<string, number>());
  const [removing, setRemoving] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [online, setOnline] = useState(false);
  const [lastSeen, setLastSeen] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const typingChannel = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const typingSentAt = useRef(0);
  const peerId = peer.id;

  const add = (message: ChatMessage) => setMessages((list) => (list.some((m) => m.id === message.id) ? list : [...list, message]));

  useEffect(() => {
    let live = true;
    const seen = () => { if (document.visibilityState === "visible") void markRead(peerId); };
    const load = () => fetchThread(me, peerId)
      .then((list) => { if (live) { setMessages(list); seen(); } })
      .catch(() => toast.error("Messages could not be loaded"))
      .finally(() => { if (live) setLoaded(true); });
    void load();
    void fetchLastSeen(peerId).then((value) => { if (live) setLastSeen(value); });

    const rows = supabase
      .channel(`chat-thread-${me}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `recipient_id=eq.${me}` }, (payload) => {
        const message = payload.new as ChatMessage;
        if (message.sender_id !== peerId) return;
        add(message); setTyping(false); seen();
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages", filter: `sender_id=eq.${me}` }, (payload) => {
        const message = payload.new as ChatMessage;
        setMessages((list) => list.map((m) => (m.id === message.id ? message : m)));
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages", filter: `recipient_id=eq.${me}` }, (payload) => {
        const message = payload.new as ChatMessage;
        // A new thumbnail changes only the image; per-side hidden state stays local.
        if(message.thumbnail_url) setMessages(list=>list.map(m=>m.id===message.id?{...m,thumbnail_url:message.thumbnail_url??null}:m));
        if (message.deleted_for_everyone_at) setMessages((list) => list.map((m) => (m.id === message.id ? message : m)));
      })
      // Load once listening (and again after a reconnect), so nothing sent in between is missed.
      .subscribe((status) => { if (status === "SUBSCRIBED") void load(); });

    let typingTimer: number | undefined;
    const typingRoom = supabase
      .channel(typingTopic(me, peerId), { config: { private: true } })
      .on("broadcast", { event: "typing" }, () => {
        setTyping(true); window.clearTimeout(typingTimer);
        typingTimer = window.setTimeout(() => setTyping(false), TYPING_SHOW_MS);
      })
      .subscribe();
    typingChannel.current = typingRoom;

    const presence = supabase.channel(onlineTopic(peerId), { config: { private: true } });
    presence
      .on("presence", { event: "sync" }, () => {
        const isOnline = Object.keys(presence.presenceState()).length > 0;
        setOnline(isOnline);
        if (!isOnline) void fetchLastSeen(peerId).then((value) => { if (live) setLastSeen(value); });
      })
      .subscribe();

    document.addEventListener("visibilitychange", seen);
    return () => {
      live = false; window.clearTimeout(typingTimer); typingChannel.current = null;
      document.removeEventListener("visibilitychange", seen);
      void supabase.removeChannel(rows); void supabase.removeChannel(typingRoom); void supabase.removeChannel(presence);
    };
  }, [me, peerId]);

  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [messages.length, typing]);

  const onType = (value: string) => {
    setText(value);
    if (!value.trim() || Date.now() - typingSentAt.current < TYPING_SEND_MS) return;
    typingSentAt.current = Date.now();
    void typingChannel.current?.send({ type: "broadcast", event: "typing", payload: {} });
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try { add(await sendText(me, peerId, body)); setText(""); typingSentAt.current = 0; }
    catch { toast.error("Message could not be sent"); } finally { setSending(false); }
  };
  const remove = async () => {
    const id = removing;
    setRemoving(null);
    if (!id) return;
    try { await deleteMessage(id, Boolean(target?.voice_url || target?.media_url)); setMessages((list) => list.filter((m) => m.id !== id)); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Message could not be deleted"); }
  };
  const removeForEveryone = async () => {
    const id = removing;
    setRemoving(null);
    if (!id) return;
    try {
      await deleteMessageForEveryone(id, Boolean(target?.voice_url || target?.media_url));
      setMessages((list) => list.map((m) => (m.id === id ? { ...m, content: "This message was deleted", image_path: null, deleted_for_everyone_at: new Date().toISOString() } : m)));
    } catch (e) { toast.error(e instanceof Error ? e.message : "Message could not be deleted"); }
  };
  const target = messages.find((m) => m.id === removing);
  const submitSticker = async (sticker: Sticker) => {
    if (sending || voiceBusy || mediaBusy) return;
    setSending(true);
    try { add(await sendSticker(me, peerId, sticker)); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Sticker could not be sent."); }
    finally { setSending(false); }
  };
  const canDeleteForEveryone = Boolean(target && target.sender_id === me && !target.deleted_for_everyone_at);
  const name = peer.display_name || peer.username || "Conversation";
  const status = chatStatus({ typing, online, lastSeen });
  const mediaItems: ViewerItem[] = messages.filter(m => !m.deleted_for_everyone_at && (m.media_url || m.image_path)).map(m => ({ id: m.id, kind: m.message_type === 'video' ? 'video' : 'photo', ...(m.media_url ? { url: m.media_url } : m.image_path ? { resolveUrl: () => photoUrl(m.image_path!) } : {}), thumbnailUrl:m.thumbnail_url??null, position: mediaPositions.current.get(m.id) ?? 0 }));
  return (
    <>
      <header className="sticky top-0 z-20 -mx-4 flex items-center gap-2 border-b border-border bg-background px-2 py-2">
        <Button size="icon" variant="ghost" aria-label="Back to chats" onClick={onBack}><ArrowLeft /></Button>
        <ProfileLink userId={peer.id} name={name}><ChatAvatar name={name} url={peer.avatar_url} online={online} /></ProfileLink>
        <div className="min-w-0 flex-1">
          <ProfileLink userId={peer.id} name={name}><h1 className="truncate text-base font-bold text-foreground">{name}</h1></ProfileLink>
          <p aria-live="polite" className={`truncate text-xs ${typing || online ? "font-semibold text-sidoo-green" : "text-muted-foreground"}`}>{status}</p>
        </div>
        <ReportBlockButtons userId={peer.id} username={peer.username} />
      </header>
      <div className="my-4 flex min-h-72 flex-col gap-2">
        {loaded && messages.length === 0 && <p className="text-sm text-muted-foreground">No messages yet.</p>}
        {messages.map((m) => {
          const mine = m.sender_id === me;
          return (
            <div key={m.id} className={`flex max-w-[92%] items-center gap-1 ${mine ? "flex-row-reverse self-end" : "self-start"}`}>
            <div className={`min-w-0 rounded-2xl px-3 py-2 text-sm ${m.message_type === "sticker" && !m.deleted_for_everyone_at ? "text-foreground" : mine ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground"}`}>
              {m.deleted_for_everyone_at ? <p className="italic opacity-80">This message was deleted</p> : m.message_type === "sticker" && m.sticker_id && m.sticker_url ? <StickerImage sticker={{ id: m.sticker_id, image_url: m.sticker_url }} onSend={s => void submitSticker(s)} /> : m.message_type === "voice" ? <VoiceMessage message={m} sender={mine ? myPerson : peer} mine={mine} /> : m.media_url ? <ChatMediaBubble message={m} onOpen={() => setViewerId(m.id)} /> : m.image_path ? <ChatPhoto path={m.image_path} onOpen={() => setViewerId(m.id)} /> : <p className="whitespace-pre-wrap break-words">{m.content}</p>}
              <p className="mt-1 flex items-center justify-end gap-1 text-[10px]">
                <time className="opacity-70" title={chatListTime(m.created_at)}>{clock(m.created_at)}</time>
                {mine && !m.deleted_for_everyone_at && <ChatTicks message={m} />}
              </p>
            </div>
            <button type="button" aria-label="Delete message" className="shrink-0 rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive" onClick={() => setRemoving(m.id)}>
              <Trash2 className="h-3.5 w-3.5" />
            </button>
            </div>
          );
        })}
        {typing && <p className="self-start rounded-2xl bg-secondary px-3 py-2 text-sm italic text-muted-foreground">typing...</p>}
        <div ref={endRef} className="scroll-mb-56" />
      </div>
      <form onSubmit={submit} className="sticky bottom-16 z-20 -mx-4 bg-background px-4 pb-16 pt-2">
        <EmojiComposer value={text} onChange={onType} onSticker={s => void submitSticker(s)} label="Message" placeholder="Message" maxLength={2000} disabled={voiceBusy || mediaBusy || sending}
          leading={<ChatAttachment key={peerId} peer={peerId} disabled={sending || voiceBusy} onSent={add} onBusy={setMediaBusy} />}
          trailing={text.trim() ? <Button type="submit" size="icon" disabled={sending || mediaBusy} aria-label="Send message"><Send className="h-4 w-4" /></Button> : <VoiceRecorder me={me} peer={peerId} disabled={sending || mediaBusy} onSent={add} onBusy={setVoiceBusy} />} />
      </form>
      <ConfirmDelete open={removing !== null} title="Delete this message?" body={canDeleteForEveryone ? "Delete it only from your chat, or for both of you." : "It will be removed from your chat."} action={canDeleteForEveryone ? "Delete for me" : "Delete"} extraAction={canDeleteForEveryone ? "Delete for everyone" : undefined} onCancel={() => setRemoving(null)} onConfirm={() => void remove()} onExtra={() => void removeForEveryone()} />
      {viewerId && <MediaViewer items={mediaItems} initialId={viewerId} onClose={() => setViewerId(null)} onPosition={(id,time) => mediaPositions.current.set(id,time)} />}
    </>
  );
}

function ChatMediaBubble({ message, onOpen }: { message: ChatMessage; onOpen: () => void }) {

  return <button type="button" aria-label={message.message_type === 'video' ? 'Open video attachment' : 'Open photo attachment'} onClick={onOpen} className="relative block h-56 w-56 overflow-hidden rounded-lg bg-black">
    <PostThumbnail post={{video_url:message.media_url??'',post_type:message.message_type,thumbnail_url:message.thumbnail_url??null,title:message.message_type==='video'?'Video thumbnail':'Photo'}} />
    {message.message_type==='video'&&<span className="absolute bottom-2 right-2 rounded bg-background/80 px-1.5 text-xs text-foreground">{mediaDuration(message.media_duration??0)}</span>}
  </button>;
}
