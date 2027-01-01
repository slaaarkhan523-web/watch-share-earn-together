import { expect, it } from 'vitest';
import { getFeedCache, removeFeedVideo, resetFeedCache } from '@/lib/feed-session';
import type { FeedVideo } from '@/components/VideoFeed';
const clip = (id: string) => ({ id } as FeedVideo);
it('retains separate For You, Following and selected-video positions', () => {
  const all = getFeedCache('all'), following = getFeedCache('following'), selected = getFeedCache('selected');
  all.videos = [clip('a'), clip('b')]; all.index = 1; all.positions.set('b', 12);
  following.videos = [clip('a')]; following.index = 0;
  selected.videos = [clip('b')];
  expect(getFeedCache('all').index).toBe(1); expect(getFeedCache('all').positions.get('b')).toBe(12); expect(getFeedCache('following').index).toBe(0); expect(getFeedCache('selected').videos[0]?.id).toBe('b');
});
it('profile deletion removes the video from every cached feed without resetting the next video playback', () => {
  const all = getFeedCache('all'), following = getFeedCache('following');
  all.videos = [clip('a'), clip('b'), clip('c')]; all.offset = 3; all.index = 2; all.positions.set('c', 15);
  following.videos = [clip('b')]; following.index = 0; following.offset = 1;
  removeFeedVideo('b');
  expect(all.videos.map(v => v.id)).toEqual(['a', 'c']); expect(all.index).toBe(1); expect(all.offset).toBe(2); expect(all.positions.get('c')).toBe(15); expect(following.videos).toEqual([]); expect(following.index).toBe(0);
  removeFeedVideo('b'); expect(all.offset).toBe(2);
});
it('new-post refresh clears all feeds and begins at the newest item', () => {
  const all = getFeedCache('all'); all.exhausted = true; all.index = 4; resetFeedCache(); expect(all.index).toBe(0); expect(all.videos).toEqual([]); expect(all.offset).toBe(0); expect(all.exhausted).toBe(false);
});
