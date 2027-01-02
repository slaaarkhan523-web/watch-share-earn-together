export const STICKER_LIMIT = 100;
export const STICKER_MAX_BYTES = 512 * 1024;
export type Sticker = { id: string; image_url: string };
export function insertEmoji(text: string, emoji: string, start: number, end: number, max: number) {
  const value = text.slice(0, start) + emoji + text.slice(end);
  return value.length <= max ? { value, caret: start + emoji.length } : { value: text, caret: start };
}
/** Validate bounded PNG/WebP dimensions without a native server image library. */
export function stickerDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.slice(start, end));
  if (bytes.length >= 24 && ascii(1, 4) === 'PNG' && bytes[0] === 137 && ascii(12, 16) === 'IHDR') return { width: v.getUint32(16), height: v.getUint32(20) };
  if (bytes.length < 30 || ascii(0,4) !== 'RIFF' || ascii(8,12) !== 'WEBP') return null;
  if (ascii(12,16) === 'VP8X') return {width:1+(bytes[24]??0)+((bytes[25]??0)<<8)+((bytes[26]??0)<<16),height:1+(bytes[27]??0)+((bytes[28]??0)<<8)+((bytes[29]??0)<<16)};
  if (ascii(12,16) === 'VP8 ' && bytes[23]===157 && bytes[24]===1 && bytes[25]===42) return {width:v.getUint16(26,true)&16383,height:v.getUint16(28,true)&16383};
  if (ascii(12,16)==='VP8L' && bytes[20]===47) { const bits=v.getUint32(21,true); return {width:(bits&16383)+1,height:((bits>>>14)&16383)+1}; }
  return null;
}
export async function stickerHash(bytes: ArrayBuffer): Promise<string> {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)), n=>n.toString(16).padStart(2,'0')).join('');
}
