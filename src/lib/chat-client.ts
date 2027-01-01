import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { deleteVoiceMedia } from "@/lib/voice-client";

export type ChatMessage = Omit<Tables<"messages">,"thumbnail_url"> & {thumbnail_url?:string|null};
export type ChatPerson = { id: string; username: string; display_name: string; avatar_url: string | null };
export type ChatSummary = { peer_id: string; content: string; has_photo: boolean; sender_id: string; created_at: string; delivered_at: string | null; read_at: string | null; unread: number };
const THREAD_PAGE = 100;

export async function fetchChatList(): Promise<ChatSummary[]> {
  const { data, error } = await supabase.rpc("get_chat_list");
  if (error) throw new Error("Chats could not be loaded");
  return data ?? [];
}

export async function fetchPeople(me: string, ids: string[]): Promise<ChatPerson[]> {
  const columns = "id,username,display_name,avatar_url";
  const [listed, known] = await Promise.all([
    supabase.from("profiles_public").select(columns).neq("id", me).order("username").limit(100),
    ids.length ? supabase.from("profiles_public").select(columns).in("id", ids).limit(100) : Promise.resolve({ data: [] }),
  ]);
  const people = new Map<string, ChatPerson>();
  for (const p of [...(known.data ?? []), ...(listed.data ?? [])]) {
    if (p.id) people.set(p.id, { id: p.id, username: p.username ?? "", display_name: p.display_name ?? "", avatar_url: p.avatar_url ?? null });
  }
  return [...people.values()];
}

/** The newest messages of one conversation, oldest first. */
export async function fetchThread(me: string, peer: string): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .or(`and(sender_id.eq.${me},recipient_id.eq.${peer}),and(sender_id.eq.${peer},recipient_id.eq.${me})`)
    .order("created_at", { ascending: false })
    .limit(THREAD_PAGE);
  if (error) throw new Error("Messages could not be loaded");
  return (data ?? []).reverse();
}

export async function sendText(me: string, peer: string, text: string): Promise<ChatMessage> {
  const { data, error } = await supabase.from("messages").insert({ sender_id: me, recipient_id: peer, content: text }).select().single();
  if (error) throw new Error("Message could not be sent");
  return data;
}

/** New chat photos use Bunny; the signed-URL reader below preserves old messages. */
export async function sendPhoto(_me: string, peer: string, file: File): Promise<ChatMessage> {
  const { sendChatMedia } = await import('./chat-media-client');
  return sendChatMedia(peer, { id: crypto.randomUUID(), file, kind: 'photo', duration: 0 }, () => {}, new AbortController().signal);
}

export async function photoUrl(path: string): Promise<string | null> {
  const { data } = await supabase.storage.from("chat-photos").createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

// Awaited on purpose: a database call that is never awaited is never sent.
export async function markDelivered(): Promise<void> { await supabase.rpc("mark_messages_delivered"); }
export async function markRead(peer: string): Promise<void> { await supabase.rpc("mark_chat_read", { p_peer: peer }); }
export async function touchPresence(): Promise<void> { await supabase.rpc("touch_chat_presence"); }

/** Removes one message from the signed-in person's side only. */
export async function deleteMessage(id: string, voice = false): Promise<void> {
  if (voice) { await deleteVoiceMedia("me", id); return; }
  const { error } = await supabase.rpc("delete_chat_message", { p_id: id });
  if (error) throw new Error("Message could not be deleted");
}
/** Wipes a message the signed-in person sent, for both people. */
export async function deleteMessageForEveryone(id: string, voice = false): Promise<void> {
  if (voice) { await deleteVoiceMedia("everyone", id); return; }
  const { data, error } = await supabase.rpc("delete_chat_message_for_everyone", { p_id: id });
  if (error || !data) throw new Error("Message could not be deleted");
}
/** Removes the whole conversation with one person from the signed-in person's side only. */
export async function deleteChat(peer: string): Promise<void> {
  await deleteVoiceMedia("chat", peer);
}

export async function fetchLastSeen(userId: string): Promise<string | null> {
  const { data } = await supabase.from("chat_presence").select("last_seen_at").eq("user_id", userId).maybeSingle();
  return data?.last_seen_at ?? null;
}
