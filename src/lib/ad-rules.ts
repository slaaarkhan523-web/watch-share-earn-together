import type { Tables } from "@/integrations/supabase/types";

export type AdFormat = "banner" | "interstitial" | "native" | "app_open";
export function canShowAd(
  settings: Pick<
    Tables<"app_public_settings">,
    | "ads_enabled"
    | "banner_enabled"
    | "interstitial_enabled"
    | "native_enabled"
    | "app_open_enabled"
  > | null,
  isVip: boolean,
  format: AdFormat,
): boolean {
  return Boolean(settings?.ads_enabled && !isVip && settings[`${format}_enabled`]);
}
export function adUnitId(
  settings: Pick<
    Tables<"app_public_settings">,
    "admob_banner_id" | "admob_interstitial_id" | "admob_native_id" | "admob_app_open_id"
  > | null,
  format: AdFormat,
): string | null {
  const value = settings?.[`admob_${format}_id`].trim();
  return value ? value : null;
}
export function shouldShowInterstitial(count: number, interval: number): boolean {
  return Number.isInteger(interval) && interval > 0 && count > 0 && count % interval === 0;
}
export type NativeFeedItem<T> = { kind: "video"; video: T } | { kind: "native"; slotKey: string };
export function withNativeAds<T extends { id: string }>(videos: T[], enabled: boolean): NativeFeedItem<T>[] {
  return videos.flatMap((video, index): NativeFeedItem<T>[] => [
    { kind: "video", video },
    ...(enabled && (index + 1) % 5 === 0 ? [{ kind: "native" as const, slotKey: `after-${video.id}` }] : []),
  ]);
}
export function withinAppStart(startedAt: number, now: number, interacted: boolean): boolean {
  return !interacted && now - startedAt >= 0 && now - startedAt < 5000;
}
export function safeAdUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}
