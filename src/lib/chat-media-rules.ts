import { MAX_UPLOAD_BYTES, PHOTO_MAX_BYTES } from './upload-rules';
export type ChatMediaKind = 'photo' | 'video';
export const chatMediaLimit = (kind: ChatMediaKind) => kind === 'photo' ? PHOTO_MAX_BYTES : MAX_UPLOAD_BYTES;
export function chatMediaError(kind: ChatMediaKind, bytes: number): string | null {
  if (!bytes) return 'Please choose a file.';
  if (bytes > chatMediaLimit(kind)) return `This ${kind} is too big. The limit is ${chatMediaLimit(kind) / 1024 / 1024} MB.`;
  return null;
}
export function mediaDuration(seconds: number) { const n = Math.max(0, Math.floor(seconds)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2,'0')}`; }
export function ownChatMediaPath(url: string, sender: string): string | null {
  const prefix = `https://sidoo-pictures.b-cdn.net/chat/${sender}/`;
  if (!url.startsWith(prefix)) return null;
  const name = url.slice(prefix.length);
  return /^[0-9a-f-]{36}\.(jpg|mp4|mov|webm)$/i.test(name) ? `chat/${sender}/${name}` : null;
}
