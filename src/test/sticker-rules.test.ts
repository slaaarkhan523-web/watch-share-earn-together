// @vitest-environment node
import { expect,it } from 'vitest';
import { insertEmoji,stickerDimensions,stickerHash } from '@/lib/sticker-rules';
it('inserts multiple emojis with text at the selected caret',()=>{expect(insertEmoji('Hello world','😀',6,6,2000)).toEqual({value:'Hello 😀world',caret:8});expect(insertEmoji('Hello 😀world','❤️',8,13,2000).value).toBe('Hello 😀❤️');});
it('respects the existing text ceiling without splitting an emoji',()=>{expect(insertEmoji('abc','😀',3,3,4)).toEqual({value:'abc',caret:3});});
it('identical sticker bytes have exactly the same fingerprint',async()=>{const a=new TextEncoder().encode('sticker');expect(await stickerHash(a.buffer)).toBe(await stickerHash(a.slice().buffer));expect(await stickerHash(a.buffer)).not.toBe(await stickerHash(new TextEncoder().encode('different').buffer));});
it('reads PNG and WebP dimensions and rejects non-images',()=>{const b=new Uint8Array(30);b.set([137,80,78,71],0);b.set([73,72,68,82],12);const v=new DataView(b.buffer);v.setUint32(16,512);v.setUint32(20,512);expect(stickerDimensions(b)).toEqual({width:512,height:512});const w=new Uint8Array(30);w.set(new TextEncoder().encode('RIFF'),0);w.set(new TextEncoder().encode('WEBPVP8X'),8);w[24]=255;w[25]=1;w[27]=255;w[28]=1;expect(stickerDimensions(w)).toEqual({width:512,height:512});expect(stickerDimensions(new Uint8Array([1,2]))).toBeNull();});
