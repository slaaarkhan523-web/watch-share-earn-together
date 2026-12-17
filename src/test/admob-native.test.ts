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
  loadAppOpen: vi.fn(),
  isAppOpenLoaded: vi.fn(),
  showAppOpen: vi.fn(),
  createFeed: vi.fn(),
}));

vi.mock("@capacitor-community/admob", () => ({
  AdMob: native,
  AdmobConsentStatus: { REQUIRED: "REQUIRED" },
  BannerAdSize: { ADAPTIVE_BANNER: "ADAPTIVE_BANNER" },
  BannerAdPosition: { BOTTOM_CENTER: "BOTTOM_CENTER" },
  NativeAdFeed: { create: native.createFeed },
  NativeAdTemplate: { Medium: "medium" },
}));

function setNative(value: boolean) {
  Object.defineProperty(window, "Capacitor", {
    configurable: true,
    value: { isNativePlatform: () => value },
  });
}

beforeEach(() => {
  vi.resetModules();
  vi.resetAllMocks();
  setNative(true);
  native.requestConsentInfo.mockResolvedValue({
    canRequestAds: true,
    isConsentFormAvailable: false,
    status: "NOT_REQUIRED",
  });
  native.prepareInterstitial.mockResolvedValue({ adUnitId: "ca-app-pub-8571371872113405/3304235316" });
  native.loadAppOpen.mockResolvedValue({ adUnitId: "app-open-unit" });
  native.isAppOpenLoaded.mockResolvedValue({ value: true });
  native.createFeed.mockResolvedValue({ feedId: "sidoo-video-feed" });
});

afterEach(() => {
  Reflect.deleteProperty(window, "Capacitor");
});

describe("native AdMob bridge", () => {
  it("does nothing when a database ad unit ID is missing", async () => {
    const ads = await import("@/lib/admob-native");
    expect(await ads.showNativeBanner(" ", "Home Feed")).toBe(false);
    expect(await ads.showNativeInterstitial("")).toBe(false);
    expect(native.requestConsentInfo).not.toHaveBeenCalled();
  });
  it("creates an SDK-owned native feed with the supplied ID", async () => {
    const ads = await import("@/lib/admob-native");
    expect(await ads.createNativeAdFeed("native-unit")).toEqual({ feedId: "sidoo-video-feed" });
    expect(native.createFeed).toHaveBeenCalledWith(expect.objectContaining({
      feedId: "sidoo-video-feed", adId: "native-unit", template: "medium",
    }));
  });
  it("shows App Open once per app session using the supplied ID", async () => {
    const ads = await import("@/lib/admob-native");
    expect(await ads.showNativeAppOpen("app-open-unit", () => true)).toBe(true);
    expect(native.loadAppOpen).toHaveBeenCalledWith({ adId: "app-open-unit" });
    expect(native.showAppOpen).toHaveBeenCalledWith({ adId: "app-open-unit" });
    expect(await ads.showNativeAppOpen("app-open-unit", () => true)).toBe(false);
    expect(native.showAppOpen).toHaveBeenCalledOnce();
  });
  it("never presents a late App Open ad after startup ends", async () => {
    const ads = await import("@/lib/admob-native");
    let ready = true;
    native.loadAppOpen.mockImplementation(async () => { ready = false; return { adUnitId: "app-open-unit" }; });
    expect(await ads.showNativeAppOpen("app-open-unit", () => ready)).toBe(false);
    expect(native.showAppOpen).not.toHaveBeenCalled();
  });
  it("skips App Open with no fill or denied consent", async () => {
    const ads = await import("@/lib/admob-native");
    native.isAppOpenLoaded.mockResolvedValue({ value: false });
    expect(await ads.showNativeAppOpen("app-open-unit", () => true)).toBe(false);
    expect(native.showAppOpen).not.toHaveBeenCalled();
    vi.resetModules();
    native.requestConsentInfo.mockResolvedValue({ canRequestAds: false });
    const denied = await import("@/lib/admob-native");
    expect(await denied.createNativeAdFeed("native-unit")).toBeNull();
    expect(await denied.showNativeAppOpen("app-open-unit", () => true)).toBe(false);
  });
  it("skips Native and App Open outside Android or with missing IDs", async () => {
    const ads = await import("@/lib/admob-native");
    expect(await ads.createNativeAdFeed(" ")).toBeNull();
    expect(await ads.showNativeAppOpen("", () => true)).toBe(false);
    setNative(false);
    expect(await ads.createNativeAdFeed("native-unit")).toBeNull();
    expect(await ads.showNativeAppOpen("app-open-unit", () => true)).toBe(false);
    expect(native.createFeed).not.toHaveBeenCalled();
    expect(native.loadAppOpen).not.toHaveBeenCalled();
  });

  it("initializes the SDK and shows the database banner above the bottom navigation", async () => {
    const ads = await import("@/lib/admob-native");
    expect(await ads.showNativeBanner("ca-app-pub-8571371872113405/5781069891", "Home Feed")).toBe(true);
    expect(native.initialize).toHaveBeenCalledOnce();
    expect(native.showBanner).toHaveBeenCalledWith({
      adId: "ca-app-pub-8571371872113405/5781069891",
      adSize: "ADAPTIVE_BANNER",
      position: "BOTTOM_CENTER",
      margin: 64,
    });
    await ads.hideNativeBanner("Home Feed");
    expect(native.hideBanner).toHaveBeenCalledOnce();
  });

  it("prepares and shows the database interstitial unit", async () => {
    const ads = await import("@/lib/admob-native");
    expect(await ads.showNativeInterstitial("ca-app-pub-8571371872113405/3304235316")).toBe(true);
    expect(native.prepareInterstitial).toHaveBeenCalledWith({
      adId: "ca-app-pub-8571371872113405/3304235316",
      immersiveMode: true,
    });
    expect(native.showInterstitial).toHaveBeenCalledWith({ adId: "ca-app-pub-8571371872113405/3304235316" });
  });

  it("is a no-op on the website", async () => {
    setNative(false);
    const ads = await import("@/lib/admob-native");
    expect(await ads.showNativeInterstitial("ca-app-pub-8571371872113405/3304235316")).toBe(false);
    expect(native.prepareInterstitial).not.toHaveBeenCalled();
  });
});
