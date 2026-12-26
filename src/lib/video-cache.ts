import type Hls from "hls.js";
import type { LoaderContext, LoaderConfiguration, LoaderCallbacks } from "hls.js";

// Finished media only: bounded browser cache, never user account data or a server cache.
const CACHE = "sidoo-media-v1";
const MAX_ENTRIES = 80;
const MAX_BYTES = 24 * 1024 * 1024;
export async function cacheMedia(url: string, data: ArrayBuffer | string): Promise<void> {
  if (typeof caches === "undefined") return;
  const bytes = typeof data === "string" ? new TextEncoder().encode(data).byteLength : data.byteLength;
  if (bytes > 2 * 1024 * 1024) return;
  try {
    const cache = await caches.open(CACHE);
    await cache.put(url, new Response(data, { headers: { "x-size": String(bytes), "x-stored": String(Date.now()) } }));
    const keys = await cache.keys();
    let size = 0;
    for (const key of [...keys].reverse()) {
      const entry = await cache.match(key);
      size += Number(entry?.headers.get("x-size") ?? 0);
      if (size > MAX_BYTES || keys.indexOf(key) < keys.length - MAX_ENTRIES) await cache.delete(key);
    }
  } catch { /* Caching is optional on phones with little free space. */ }
}
export async function readCachedMedia(url: string): Promise<Response | undefined> {
  if (typeof caches === "undefined") return;
  try {
    const cache = await caches.open(CACHE);
    const found = await cache.match(url);
    if (found && Date.now() - Number(found.headers.get("x-stored")) < 30 * 60 * 1000) return found;
    if (found) await cache.delete(url);
  } catch { /* Network loading still works. */ }
  return undefined;
}
export function cachedLoader(HlsClass: typeof Hls) {
  return class extends HlsClass.DefaultConfig.loader {
    private stopped = false;
    override abort() { this.stopped = true; super.abort(); }
    override destroy() { this.stopped = true; super.destroy(); }
    override load(context: LoaderContext, config: LoaderConfiguration, callbacks: LoaderCallbacks<LoaderContext>) {
      this.stopped = false;
      const eligible = context.responseType === "arraybuffer" && !context.rangeStart && !context.rangeEnd;
      const network = () => super.load(context, config, { ...callbacks, onSuccess: (response, stats, ctx, details) => {
        if (eligible && (typeof response.data === "string" || response.data instanceof ArrayBuffer)) void cacheMedia(context.url, response.data);
        callbacks.onSuccess(response, stats, ctx, details);
      } });
      if (!eligible) { network(); return; }
      void readCachedMedia(context.url).then(async (entry) => {
        if (this.stopped) return;
        if (!entry) { network(); return; }
        const data = await entry.arrayBuffer();
        if (this.stopped) return;
        const now = performance.now();
        this.context = context;
        this.stats.loaded = this.stats.total = data.byteLength;
        this.stats.loading = { start: now, first: now, end: now };
        callbacks.onSuccess({ url: context.url, data }, this.stats, context, null);
      }).catch(() => { if (!this.stopped) network(); });
    }
  };
}