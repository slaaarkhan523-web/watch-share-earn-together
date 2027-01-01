import {expect,it} from 'vitest';
import {thumbnailSource,thumbnailTime,SAVED_PAGE,THUMBNAIL_WIDTH} from '@/lib/thumbnails';
it('selects an interior frame near one second, including short clips',()=>{expect(thumbnailTime(10)).toBe(1);expect(thumbnailTime(0.4)).toBe(0.2);expect(thumbnailTime(0)).toBe(1);});
it('photos use themselves; new videos use saved thumbnails; old Bunny videos use their actual frame image',()=>{expect(thumbnailSource('photo','photo.jpg','other.jpg')).toBe('photo.jpg');expect(thumbnailSource('video','video.mp4','frame.jpg')).toBe('frame.jpg');expect(thumbnailSource('video','https://b.cdn.net/old/playlist.m3u8')).toBe('https://b.cdn.net/old/thumbnail.jpg');expect(thumbnailSource('video','old.mp4')).toBeUndefined();});
it('uses fifteen-item Saved expansion and small thumbnails',()=>{expect(SAVED_PAGE).toBe(15);expect(THUMBNAIL_WIDTH).toBe(360);});
