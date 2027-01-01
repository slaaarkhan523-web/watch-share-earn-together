/** The opening screen stays at least this long. */
export const SPLASH_MINIMUM_MS = 1800;
/** It never stays longer than this, even if loading stalls. */
export const SPLASH_LIMIT_MS = 8000;

/** Closes by itself after the minimum time or when the app has loaded, whichever is later. */
export function splashDone(elapsedMs: number, appLoaded: boolean): boolean {
  if (elapsedMs >= SPLASH_LIMIT_MS) return true;
  return appLoaded && elapsedMs >= SPLASH_MINIMUM_MS;
}
