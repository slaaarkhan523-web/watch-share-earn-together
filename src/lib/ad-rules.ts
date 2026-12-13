import type { Tables } from "@/integrations/supabase/types";

export type AdFormat = "banner" | "interstitial" | "rewarded" | "native";
export const AD_REWARD = { coins: 50, dailyAds: 10, dailyCoins: 500 } as const;
export function canShowAd(
  settings: Pick<
    Tables<"app_public_settings">,
    | "ads_enabled"
    | "banner_enabled"
    | "interstitial_enabled"
    | "rewarded_enabled"
    | "native_enabled"
  > | null,
  isVip: boolean,
  format: AdFormat,
): boolean {
  return Boolean(settings?.ads_enabled && !isVip && settings[`${format}_enabled`]);
}
export function adUnitId(
  settings: Pick<
    Tables<"app_public_settings">,
    "admob_banner_id" | "admob_interstitial_id" | "admob_rewarded_id" | "admob_native_id"
  > | null,
  format: AdFormat,
): string | null {
  const value = settings?.[`admob_${format}_id`].trim();
  return value ? value : null;
}
export function shouldShowInterstitial(count: number, interval: number): boolean {
  return Number.isInteger(interval) && interval > 0 && count > 0 && count % interval === 0;
}
export function rewardedCoins(
  completed: boolean,
  verified: boolean,
  adsToday: number,
  isVip: boolean,
  enabled: boolean,
): number {
  return completed &&
    verified &&
    enabled &&
    !isVip &&
    Number.isInteger(adsToday) &&
    adsToday >= 0 &&
    adsToday < AD_REWARD.dailyAds
    ? AD_REWARD.coins
    : 0;
}
export function safeAdUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}
