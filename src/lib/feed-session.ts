import type { FeedVideo } from '@/components/VideoFeed';
export type FeedCache = { videos: FeedVideo[]; index: number; offset: number; exhausted: boolean; inflight: Promise<void> | null; positions: Map<string, number> };
const caches = new Map<string, FeedCache>();
export function getFeedCache(key: string): FeedCache {
  let cache = caches.get(key);
  if (!cache) {
    cache = { videos: [], index: 0, offset: 0, exhausted: false, inflight: null, positions: new Map() };
    if (caches.size >= 20) caches.delete(caches.keys().next().value ?? '');
    caches.set(key, cache);
  }
  return cache;
}
/** Also applies when deletion happens on a profile and no feed is mounted. */
export function removeFeedVideo(id: string) {
  for (const cache of caches.values()) {
    const at = cache.videos.findIndex(v => v.id === id);
    if (at < 0) continue;
    cache.videos = cache.videos.filter(v => v.id !== id);
    cache.offset = Math.max(0, cache.offset - 1);
    cache.index = Math.max(0, Math.min(cache.index - (at < cache.index ? 1 : 0), cache.videos.length - 1));
    cache.positions.delete(id);
  }
}
export function resetFeedCache() {
  for (const cache of caches.values()) { cache.videos = []; cache.index = 0; cache.offset = 0; cache.exhausted = false; cache.positions.clear(); }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('sidoo-feed-refresh'));
}
