import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const native = vi.hoisted(() => ({
  requestConsentInfo: vi.fn(),
  showConsentForm: vi.fn(),
  initialize: vi.fn(),
  showBanner: vi.fn(),
  hideBanner: vi.fn(),
  removeBanner: vi.fn(),
  prepareInterstitial: vi.fn(),
  showInterstitial: vi.fn(),
  prepareRewardVideoAd: vi.fn(),
  showRewardVideoAd: vi.fn(),
}));

vi.mock("@capacitor-community/admob", () => ({
  AdMob: native,
  AdmobConsentStatus: { REQUIRED: "REQUIRED" },
  BannerAdSize: { ADAPTIVE_BANNER: "ADAPTIVE_BANNER" },
  BannerAdPosition: { BOTTOM_CENTER: "BOTTOM_CENTER" },
}));

function setNative(value: boolean) {
  Object.defineProperty(window, "Capacitor", {
    configurable: true,
    value: { isNativePlatform: () => value },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  setNative(true);
  native.requestConsentInfo.mockResolvedValue({
    canRequestAds: true,
    isConsentFormAvailable: false,
    status: "NOT_REQUIRED",
  });
  native.prepareInterstitial.mockResolvedValue({ adUnitId: "ca-app-pub-real/interstitial" });
  native.showRewardVideoAd.mockResolvedValue({ amount: 1, type: "reward" });
});

afterEach(() => {
  Reflect.deleteProperty(window, "Capacitor");
});

describe("native AdMob bridge", () => {
  it("does nothing when a database ad unit ID is missing", async () => {
    const ads = await import("@/lib/admob-native");
    expect(await ads.showNativeBanner(" ", "Home Feed")).toBe(false);
    expect(await ads.showNativeInterstitial("")).toBe(false);
    expect(await ads.showNativeRewarded("", "user-1")).toBe("unavailable");
    expect(native.requestConsentInfo).not.toHaveBeenCalled();
  });

  it("initializes the SDK and shows the database banner above the bottom navigation", async () => {
    const ads = await import("@/lib/admob-native");
    expect(await ads.showNativeBanner("ca-app-pub-real/banner", "Home Feed")).toBe(true);
    expect(native.initialize).toHaveBeenCalledOnce();
    expect(native.showBanner).toHaveBeenCalledWith({
      adId: "ca-app-pub-real/banner",
      adSize: "ADAPTIVE_BANNER",
      position: "BOTTOM_CENTER",
      margin: 64,
    });
    await ads.hideNativeBanner("Home Feed");
    expect(native.hideBanner).toHaveBeenCalledOnce();
  });

  it("prepares and shows the database interstitial unit", async () => {
    const ads = await import("@/lib/admob-native");
    expect(await ads.showNativeInterstitial("ca-app-pub-real/interstitial")).toBe(true);
    expect(native.prepareInterstitial).toHaveBeenCalledWith({
      adId: "ca-app-pub-real/interstitial",
      immersiveMode: true,
    });
    expect(native.showInterstitial).toHaveBeenCalledWith({ adId: "ca-app-pub-real/interstitial" });
  });

  it("adds signed server verification to rewarded ads without client-side coin crediting", async () => {
    const ads = await import("@/lib/admob-native");
    expect(await ads.showNativeRewarded("ca-app-pub-real/rewarded", "user-123")).toBe("earned");
    expect(native.prepareRewardVideoAd).toHaveBeenCalledWith({
      adId: "ca-app-pub-real/rewarded",
      immersiveMode: true,
      ssv: { userId: "user-123", customData: "sidoo_coins_v1" },
    });
    expect(native.showRewardVideoAd).toHaveBeenCalledWith({ adId: "ca-app-pub-real/rewarded" });
  });

  it("treats a skipped rewarded ad as having no reward and never crashes", async () => {
    native.showRewardVideoAd.mockRejectedValueOnce({ code: "REWARDED_AD_CANCELLED" });
    const ads = await import("@/lib/admob-native");
    expect(await ads.showNativeRewarded("ca-app-pub-real/rewarded", "user-123")).toBe("dismissed");
  });

  it("is a no-op on the website", async () => {
    setNative(false);
    const ads = await import("@/lib/admob-native");
    expect(await ads.showNativeInterstitial("ca-app-pub-real/interstitial")).toBe(false);
    expect(native.prepareInterstitial).not.toHaveBeenCalled();
  });
});
