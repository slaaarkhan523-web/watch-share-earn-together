// Pure chat rules shared by the chat list and the open conversation.
export const PHOTO_TEXT = "📷 Photo";
export const ONLINE_BEAT_MS = 60_000;
export const TYPING_SHOW_MS = 3_000;
export const TYPING_SEND_MS = 2_000;

/** Conversations follow their latest message, not the order returned by a fetch. */
export function newestChatsFirst<T extends { created_at: string }>(chats: readonly T[]): T[] {
  return [...chats].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
}

export type TickState = "sent" | "delivered" | "seen";
/** One tick = sent, two ticks = delivered, blue ticks = seen. */
export function tickState(message: { delivered_at: string | null; read_at: string | null }): TickState {
  if (message.read_at) return "seen";
  return message.delivered_at ? "delivered" : "sent";
}

export const onlineTopic = (userId: string) => `online:${userId}`;
/** Both people in a chat join the same topic, whoever opens it first. */
export const typingTopic = (a: string, b: string) => `typing:${[a, b].sort().join(":")}`;

const clock = (d: Date) => d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const shortDate = (d: Date) => d.toLocaleDateString([], { day: "numeric", month: "short" });

/** Time shown on a chat box: the clock time today, "Yesterday", otherwise the date. */
export function chatListTime(iso: string, now = new Date()): string {
  const d = new Date(iso);
  if (sameDay(d, now)) return clock(d);
  const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1);
  return sameDay(d, yesterday) ? "Yesterday" : shortDate(d);
}

/** Header line under the name: typing wins over online, online over last seen. */
export function chatStatus(state: { typing: boolean; online: boolean; lastSeen: string | null }, now = new Date()): string {
  if (state.typing) return "typing...";
  if (state.online) return "Online";
  if (!state.lastSeen) return "";
  const d = new Date(state.lastSeen);
  if (sameDay(d, now)) return `Last seen today at ${clock(d)}`;
  const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1);
  return sameDay(d, yesterday) ? `Last seen yesterday at ${clock(d)}` : `Last seen ${shortDate(d)} at ${clock(d)}`;
}

/** Largest side of a photo sent in chat; bigger photos are scaled down first. */
export const PHOTO_MAX_SIDE = 1280;
export function photoSize(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(width, height, 1));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}
