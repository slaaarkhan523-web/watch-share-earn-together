import { describe, expect, it } from "vitest";
import { adUnitId, canShowAd, shouldShowInterstitial, withNativeAds, withinAppStart } from "@/lib/ad-rules";
import { AD_REWARD, rewardedCoins } from "@/lib/ad-reward-rules";
import type { Tables } from "@/integrations/supabase/types";
const settings = {
  ads_enabled: true,
  banner_enabled: true,
  interstitial_enabled: true,
  rewarded_enabled: true,
  native_enabled: true,
  app_open_enabled: true,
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
    for (const format of ["banner", "interstitial", "native", "app_open"] as const)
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
      admob_native_id: "  ",
      admob_app_open_id: " app-open-db ",
    };
    expect(adUnitId(ids, "banner")).toBe("banner-db");
    expect(adUnitId(ids, "interstitial")).toBe("interstitial-db");
    expect(adUnitId(ids, "native")).toBeNull();
    expect(adUnitId(ids, "app_open")).toBe("app-open-db");
    expect(adUnitId(null, "banner")).toBeNull();
  });
  it("adds Native ads only after every five videos, with stable video-based keys", () => {
    const videos = Array.from({ length: 12 }, (_, i) => ({ id: `video-${i + 1}` }));
    const items = withNativeAds(videos, true);
    expect(items.map((item, i) => item.kind === "native" ? i : -1).filter(i => i >= 0)).toEqual([5, 11]);
    expect(items.filter(item => item.kind === "native")).toEqual([
      { kind: "native", slotKey: "after-video-5" }, { kind: "native", slotKey: "after-video-10" },
    ]);
    expect(items.filter(item => item.kind === "video").map(item => item.video)).toEqual(videos);
    expect(withNativeAds(videos.slice(0, 4), true)).toHaveLength(4);
    expect(withNativeAds(videos, false)).toHaveLength(12);
  });
  it("respects Native and App Open format switches and missing settings", () => {
    for (const format of ["native", "app_open"] as const) {
      expect(canShowAd(settings, false, format)).toBe(true);
      expect(canShowAd({ ...settings, ads_enabled: false }, false, format)).toBe(false);
      expect(canShowAd({ ...settings, [`${format}_enabled`]: false }, false, format)).toBe(false);
      expect(canShowAd(null, false, format)).toBe(false);
    }
  });
  it("keeps text and photo posts in order without counting them as videos for Native ads", () => {
    const posts = [
      { id: "text-1", post_type: "text" },
      ...Array.from({ length: 4 }, (_, i) => ({ id: `video-${i + 1}`, post_type: "video" })),
      { id: "photo-1", post_type: "photo" },
      { id: "video-5", post_type: "video" },
      { id: "text-2", post_type: "text" },
    ];
    const items = withNativeAds(posts, true);
    expect(items.filter(item => item.kind === "video").map(item => item.video)).toEqual(posts);
    expect(items.filter(item => item.kind === "native")).toEqual([{ kind: "native", slotKey: "after-video-5" }]);
  });
  it("allows App Open only during startup and before any user interaction", () => {
    expect(withinAppStart(1000, 1000, false)).toBe(true);
    expect(withinAppStart(1000, 5999, false)).toBe(true);
    expect(withinAppStart(1000, 6000, false)).toBe(false);
    expect(withinAppStart(1000, 1001, true)).toBe(false);
  });
});
