import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { deleteChat, fetchChatList, fetchPeople, type ChatPerson, type ChatSummary } from "@/lib/chat-client";
import { chatListTime, newestChatsFirst } from "@/lib/chat-rules";
import { Input } from "@/components/ui/input";
import { ProfileLink } from "@/components/ProfileLink";
import { ChatAvatar } from "@/components/chat/ChatAvatar";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { ChatTicks } from "@/components/chat/ChatTicks";

/** One box per conversation, newest first, followed by people you have not messaged yet. */
export function ChatList({ me, blocked, onOpen }: { me: string; blocked: Set<string>; onOpen: (person: ChatPerson) => void }) {
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [people, setPeople] = useState<ChatPerson[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const [removing, setRemoving] = useState<ChatPerson | null>(null);

  const load = useCallback(async () => {
    try {
      const list = await fetchChatList();
      setChats(newestChatsFirst(list));
      setPeople(await fetchPeople(me, list.map((c) => c.peer_id)));
    } catch { toast.error("Chats could not be loaded"); } finally { setLoaded(true); }
  }, [me]);

  useEffect(() => {
    void load();
    let pending: number | undefined;
    const refresh = () => { window.clearTimeout(pending); pending = window.setTimeout(() => void load(), 300); };
    const name = `chat-list-${me}-${Math.random().toString(36).slice(2)}`;
    const channel = supabase
      .channel(name)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `recipient_id=eq.${me}` }, refresh)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `sender_id=eq.${me}` }, refresh)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages", filter: `sender_id=eq.${me}` }, refresh)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages", filter: `recipient_id=eq.${me}` }, (payload) => { if ((payload.new as { deleted_for_everyone_at?: string | null }).deleted_for_everyone_at) refresh(); })
      .subscribe((status) => { if (status === "SUBSCRIBED") refresh(); });
    return () => { window.clearTimeout(pending); void supabase.removeChannel(channel); };
  }, [me, load]);

  const remove = async () => {
    const person = removing;
    setRemoving(null);
    if (!person) return;
    try { await deleteChat(person.id); setChats((list) => list.filter((c) => c.peer_id !== person.id)); toast.success("Chat deleted"); }
    catch { toast.error("Chat could not be deleted"); }
  };

  const byId = new Map(people.map((p) => [p.id, p]));
  const matches = (p: ChatPerson) => !blocked.has(p.id) && `${p.display_name} ${p.username}`.toLowerCase().includes(search.toLowerCase());
  const active = chats.flatMap((chat) => { const person = byId.get(chat.peer_id); return person && matches(person) ? [{ chat, person }] : []; });
  const talkedTo = new Set(chats.map((c) => c.peer_id));
  const others = people.filter((p) => !talkedTo.has(p.id) && matches(p));
  const box = "flex min-w-0 flex-1 items-center gap-3 rounded-2xl border border-border bg-card p-3 text-left transition-colors hover:bg-accent";
  const pill = "shrink-0 rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground";

  return (
    <>
      <Input className="mt-4" aria-label="Search people" placeholder="Search people" value={search} onChange={(e) => setSearch(e.target.value)} />
      <ul className="mt-4 space-y-2">
        {active.map(({ chat, person }) => (
          <li key={person.id} className="flex items-center gap-1">
            <div className={box} onClick={(event) => { if (event.target instanceof Element && !event.target.closest("a,button")) onOpen(person); }}>
              <ProfileLink userId={person.id} name={person.display_name || person.username}><ChatAvatar name={person.display_name || person.username} url={person.avatar_url} /></ProfileLink>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <ProfileLink userId={person.id} name={person.display_name || person.username} className="truncate font-semibold text-foreground">{person.display_name || person.username}</ProfileLink>
                  <time className={`shrink-0 text-[11px] ${chat.unread > 0 ? "font-bold text-primary" : "text-muted-foreground"}`}>{chatListTime(chat.created_at)}</time>
                </span>
                <span className="mt-0.5 flex items-center gap-1 text-sm text-muted-foreground">
                  {chat.sender_id === me && <ChatTicks message={chat} />}
                  <span className={`truncate ${chat.unread > 0 ? "font-semibold text-foreground" : ""}`}>{chat.content}</span>
                </span>
              </span>
              {chat.unread > 0 && <span aria-label={`${chat.unread} unread`} className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-sidoo-green px-1.5 text-[11px] font-bold text-background">{chat.unread}</span>}
              <button type="button" className={pill} aria-label={`Chat with ${person.display_name || person.username}`} onClick={() => onOpen(person)}>Chat</button>
            </div>
            <button type="button" aria-label={`Delete chat with ${person.display_name || person.username}`} className="shrink-0 rounded-full p-2 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive" onClick={() => setRemoving(person)}>
              <Trash2 className="h-4 w-4" />
            </button>
          </li>
        ))}
        {others.map((person) => (
          <li key={person.id} className="flex">
            <div className={box} onClick={(event) => { if (event.target instanceof Element && !event.target.closest("a,button")) onOpen(person); }}>
              <ProfileLink userId={person.id} name={person.display_name || person.username}><ChatAvatar name={person.display_name || person.username} url={person.avatar_url} /></ProfileLink>
              <span className="min-w-0 flex-1">
                <ProfileLink userId={person.id} name={person.display_name || person.username} className="block truncate font-semibold text-foreground">{person.display_name || person.username}</ProfileLink>
                <span className="block truncate text-sm text-muted-foreground">@{person.username} · No messages yet</span>
              </span>
              <button type="button" className={pill} aria-label={`Chat with ${person.display_name || person.username}`} onClick={() => onOpen(person)}>Chat</button>
            </div>
          </li>
        ))}
      </ul>
      {loaded && active.length + others.length === 0 && <p className="py-6 text-sm text-muted-foreground">No conversations yet.</p>}
      <ConfirmDelete open={removing !== null} title="Delete this chat?" body={`All messages with ${removing?.display_name || removing?.username || "this person"} will be removed from your chats.`} onCancel={() => setRemoving(null)} onConfirm={() => void remove()} />
    </>
  );
}
