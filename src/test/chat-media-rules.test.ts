import {expect,it} from 'vitest';
import {chatMediaError,chatMediaLimit,ownChatMediaPath,mediaDuration} from '@/lib/chat-media-rules';
import {PHOTO_MAX_BYTES,MAX_UPLOAD_BYTES} from '@/lib/upload-rules';
import {adjacentMedia,zoomScale} from '@/lib/media-viewer-rules';
it('uses the exact existing post file ceilings',()=>{expect(chatMediaLimit('photo')).toBe(PHOTO_MAX_BYTES);expect(chatMediaLimit('video')).toBe(MAX_UPLOAD_BYTES);expect(chatMediaError('photo',PHOTO_MAX_BYTES)).toBeNull();expect(chatMediaError('photo',PHOTO_MAX_BYTES+1)).toContain('8 MB');expect(chatMediaError('video',MAX_UPLOAD_BYTES+1)).toContain('100 MB');});
it('recognizes only the sender’s own Bunny attachment path',()=>{const id='123e4567-e89b-42d3-a456-426614174000';expect(ownChatMediaPath(`https://sidoo-pictures.b-cdn.net/chat/me/${id}.mp4`,'me')).toBe(`chat/me/${id}.mp4`);expect(ownChatMediaPath(`https://sidoo-pictures.b-cdn.net/chat/other/${id}.jpg`,'me')).toBeNull();expect(ownChatMediaPath('https://evil.test/chat/me/file.jpg','me')).toBeNull();});
it('shows a duration without any play icon',()=>{expect(mediaDuration(15)).toBe('0:15');expect(mediaDuration(125)).toBe('2:05');});
it('bounds adjacent media and zoom',()=>{expect(adjacentMedia(0,-1,3)).toBe(0);expect(adjacentMedia(1,1,3)).toBe(2);expect(adjacentMedia(2,1,3)).toBe(2);expect(zoomScale(0.5)).toBe(1);expect(zoomScale(2)).toBe(2);expect(zoomScale(10)).toBe(5);});
