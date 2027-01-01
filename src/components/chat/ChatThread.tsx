import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ImagePlus, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { deleteMessage, deleteMessageForEveryone, fetchLastSeen, fetchThread, markRead, photoUrl, sendPhoto, sendText, type ChatMessage, type ChatPerson } from "@/lib/chat-client";
import { chatListTime, chatStatus, onlineTopic, TYPING_SEND_MS, TYPING_SHOW_MS, typingTopic } from "@/lib/chat-rules";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PermissionPrompt } from "@/components/PermissionPrompt";
import { ReportBlockButtons } from "@/components/SafetyActions";
import { ProfileLink } from "@/components/ProfileLink";
import { ChatAvatar } from "@/components/chat/ChatAvatar";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { ChatTicks } from "@/components/chat/ChatTicks";
import { VoiceMessage, stopVoicePlayback } from "@/components/chat/VoiceMessage";
import { VoiceRecorder } from "@/components/chat/VoiceRecorder";
import { useApp } from "@/lib/app-context";

const clock = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

function ChatPhoto({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => { let live = true; void photoUrl(path).then((u) => { if (live) setUrl(u); }); return () => { live = false; }; }, [path]);
  return url
    ? <img src={url} alt="Photo" width={224} height={224} className="h-56 w-56 rounded-lg object-cover" />
    : <div aria-label="Loading photo" className="h-56 w-56 animate-pulse rounded-lg bg-muted" />;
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
  const [askPhoto, setAskPhoto] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [online, setOnline] = useState(false);
  const [lastSeen, setLastSeen] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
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
        // Only a message deleted for everyone changes what the receiver sees.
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
    try { await deleteMessage(id, target?.message_type === "voice"); setMessages((list) => list.filter((m) => m.id !== id)); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Message could not be deleted"); }
  };
  const removeForEveryone = async () => {
    const id = removing;
    setRemoving(null);
    if (!id) return;
    try {
      await deleteMessageForEveryone(id, target?.message_type === "voice");
      setMessages((list) => list.map((m) => (m.id === id ? { ...m, content: "This message was deleted", image_path: null, deleted_for_everyone_at: new Date().toISOString() } : m)));
    } catch (e) { toast.error(e instanceof Error ? e.message : "Message could not be deleted"); }
  };
  const pickPhoto = async (file: File | undefined) => {
    if (!file || sending) return;
    if (!file.type.startsWith("image/")) { toast.error("Please choose a photo"); return; }
    setSending(true);
    try { add(await sendPhoto(me, peerId, file)); }
    catch { toast.error("Photo could not be sent"); } finally { setSending(false); }
  };

  const target = messages.find((m) => m.id === removing);
  const canDeleteForEveryone = Boolean(target && target.sender_id === me && !target.deleted_for_everyone_at);
  const name = peer.display_name || peer.username || "Conversation";
  const status = chatStatus({ typing, online, lastSeen });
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
            <div className={`min-w-0 rounded-2xl px-3 py-2 text-sm ${mine ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground"}`}>
              {m.deleted_for_everyone_at ? <p className="italic opacity-80">This message was deleted</p> : m.message_type === "voice" ? <VoiceMessage message={m} sender={mine ? myPerson : peer} mine={mine} /> : m.image_path ? <ChatPhoto path={m.image_path} /> : <p className="whitespace-pre-wrap break-words">{m.content}</p>}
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
      <form onSubmit={submit} className="sticky bottom-16 z-20 -mx-4 flex gap-2 bg-background px-4 pb-16 pt-2">
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; void pickPhoto(file); }} />
        <Button type="button" size="icon" variant="secondary" disabled={sending || voiceBusy} aria-label="Send photo" onClick={() => setAskPhoto(true)}><ImagePlus className="h-4 w-4" /></Button>
        <Input disabled={voiceBusy} aria-label="Message" placeholder="Message" value={text} maxLength={2000} onChange={(e) => onType(e.target.value)} />
        {text.trim() ? <Button type="submit" size="icon" disabled={sending} aria-label="Send message"><Send className="h-4 w-4" /></Button> : <VoiceRecorder me={me} peer={peerId} disabled={sending} onSent={add} onBusy={setVoiceBusy} />}
      </form>
      <ConfirmDelete open={removing !== null} title="Delete this message?" body={canDeleteForEveryone ? "Delete it only from your chat, or for both of you." : "It will be removed from your chat."} action={canDeleteForEveryone ? "Delete for me" : "Delete"} extraAction={canDeleteForEveryone ? "Delete for everyone" : undefined} onCancel={() => setRemoving(null)} onConfirm={() => void remove()} onExtra={() => void removeForEveryone()} />
      {askPhoto && <PermissionPrompt kinds={["photos"]} onCancel={() => setAskPhoto(false)} onAllow={() => { setAskPhoto(false); fileRef.current?.click(); }} />}
    </>
  );
}
