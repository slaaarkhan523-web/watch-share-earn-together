import { describe, expect, it } from "vitest";
import {
  AD_REWARD,
  adUnitId,
  canShowAd,
  rewardedCoins,
  shouldShowInterstitial,
} from "@/lib/ad-rules";
import type { Tables } from "@/integrations/supabase/types";
const settings = {
  ads_enabled: true,
  banner_enabled: true,
  interstitial_enabled: true,
  rewarded_enabled: true,
  native_enabled: true,
} as Tables<"app_settings">;
describe("Ad rules", () => {
  it("awards 50 coins only for a verified full watch", () => {
    expect(rewardedCoins(true, true, 0, false, true)).toBe(50);
    expect(rewardedCoins(false, true, 0, false, true)).toBe(0);
    expect(rewardedCoins(true, false, 0, false, true)).toBe(0);
  });
  it("limits rewards to ten ads and 500 coins daily", () => {
    expect(rewardedCoins(true, true, 9, false, true)).toBe(50);
    expect(rewardedCoins(true, true, 10, false, true)).toBe(0);
    expect(AD_REWARD.dailyAds * AD_REWARD.coins).toBe(500);
  });
  it("excludes VIP members from every ad and reward", () => {
    for (const format of ["banner", "interstitial", "rewarded", "native"] as const)
      expect(canShowAd(settings, true, format)).toBe(false);
    expect(rewardedCoins(true, true, 0, true, true)).toBe(0);
  });
  it("respects global and individual ad switches", () => {
    expect(canShowAd({ ...settings, ads_enabled: false }, false, "banner")).toBe(false);
    expect(canShowAd({ ...settings, banner_enabled: false }, false, "banner")).toBe(false);
    expect(canShowAd(settings, false, "banner")).toBe(true);
  });
  it("shows interstitials after three videos and five chats with admin-adjustable intervals", () => {
    expect(shouldShowInterstitial(3, 3)).toBe(true);
    expect(shouldShowInterstitial(2, 3)).toBe(false);
    expect(shouldShowInterstitial(5, 5)).toBe(true);
    expect(shouldShowInterstitial(4, 5)).toBe(false);
    expect(shouldShowInterstitial(4, 4)).toBe(true);
  });
  it("reads each unit ID from database settings and treats blank IDs as missing", () => {
    const ids = {
      admob_banner_id: " banner-db ",
      admob_interstitial_id: "interstitial-db",
      admob_rewarded_id: "",
      admob_native_id: "native-db",
    };
    expect(adUnitId(ids, "banner")).toBe("banner-db");
    expect(adUnitId(ids, "interstitial")).toBe("interstitial-db");
    expect(adUnitId(ids, "rewarded")).toBeNull();
    expect(adUnitId(null, "banner")).toBeNull();
  });
});
