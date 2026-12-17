type AdMobModule = typeof import("@capacitor-community/admob");

/** Native-only bridge: website visitors never load or simulate an AdMob ad. */
export function isNativeAdMobPlatform(): boolean {
  if (typeof window === "undefined") return false;
  const capacitor = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } })
    .Capacitor;
  return capacitor?.isNativePlatform?.() === true;
}

let sdkPromise: Promise<AdMobModule | null> | null = null;
async function getAdMob(): Promise<AdMobModule | null> {
  if (!isNativeAdMobPlatform()) return null;
  sdkPromise ??= (async () => {
    try {
      const module = await import("@capacitor-community/admob");
      const { AdMob, AdmobConsentStatus } = module;
      let consent = await AdMob.requestConsentInfo();
      if (consent.isConsentFormAvailable && consent.status === AdmobConsentStatus.REQUIRED) {
        consent = await AdMob.showConsentForm();
      }
      if (!consent.canRequestAds) return null;
      await AdMob.initialize();
      return module;
    } catch (error) {
      console.warn("AdMob initialization failed", error);
      return null;
    }
  })();
  const module = await sdkPromise;
  if (!module) sdkPromise = null;
  return module;
}

export async function createNativeAdFeed(adId: string) {
  if (!adId.trim() || !isNativeAdMobPlatform()) return null;
  try {
    const module = await getAdMob();
    if (!module) return null;
    return await module.NativeAdFeed.create({
      feedId: "sidoo-video-feed",
      adId: adId.trim(),
      template: module.NativeAdTemplate.Medium,
      visibleArea: () => ({ x: 0, y: 64, width: window.innerWidth, height: Math.max(0, window.innerHeight - 192) }),
    });
  } catch (error) {
    console.warn("AdMob native feed failed", error);
    return null;
  }
}

let appOpenAttempted = false;
let appOpenShowing = false;
export async function showNativeAppOpen(adId: string, canPresent: () => boolean): Promise<boolean> {
  const id = adId.trim();
  if (!id || !isNativeAdMobPlatform() || appOpenAttempted || !canPresent()) return false;
  appOpenAttempted = true;
  try {
    const module = await getAdMob();
    if (!module || !canPresent()) return false;
    const { adUnitId } = await module.AdMob.loadAppOpen({ adId: id });
    if (!canPresent() || interstitialShowing) return false;
    const { value } = await module.AdMob.isAppOpenLoaded({ adId: adUnitId });
    if (!value || !canPresent() || interstitialShowing) return false;
    appOpenShowing = true;
    await module.AdMob.showAppOpen({ adId: adUnitId });
    return true;
  } catch (error) {
    console.warn("AdMob app open failed", error);
    return false;
  } finally {
    appOpenShowing = false;
  }
}

let bannerOwner: string | null = null;
let bannerAdId: string | null = null;
let bannerRevision = 0;

export async function showNativeBanner(adId: string, owner: string): Promise<boolean> {
  const id = adId.trim();
  if (!id || !isNativeAdMobPlatform()) return false;
  const revision = ++bannerRevision;
  bannerOwner = owner;
  try {
    const module = await getAdMob();
    if (!module || revision !== bannerRevision || bannerOwner !== owner) return false;
    if (bannerAdId && bannerAdId !== id) {
      await module.AdMob.removeBanner();
      bannerAdId = null;
    }
    if (revision !== bannerRevision) return false;
    await module.AdMob.showBanner({
      adId: id,
      adSize: module.BannerAdSize.ADAPTIVE_BANNER,
      position: module.BannerAdPosition.BOTTOM_CENTER,
      margin: 64,
    });
    if (revision !== bannerRevision) return false;
    bannerAdId = id;
    return true;
  } catch (error) {
    console.warn("AdMob banner failed", error);
    return false;
  }
}

export async function hideNativeBanner(owner?: string): Promise<void> {
  if (!isNativeAdMobPlatform() || (owner && bannerOwner !== owner)) return;
  ++bannerRevision;
  bannerOwner = null;
  if (!bannerAdId) return;
  try {
    const { AdMob } = await import("@capacitor-community/admob");
    await AdMob.hideBanner();
    bannerAdId = null;
  } catch (error) {
    console.warn("AdMob banner could not be hidden", error);
  }
}

let interstitialShowing = false;
export async function showNativeInterstitial(adId: string): Promise<boolean> {
  const id = adId.trim();
  if (!id || interstitialShowing || appOpenShowing || !isNativeAdMobPlatform()) return false;
  interstitialShowing = true;
  try {
    const module = await getAdMob();
    if (!module) return false;
    const prepared = await module.AdMob.prepareInterstitial({ adId: id, immersiveMode: true });
    await module.AdMob.showInterstitial({ adId: prepared.adUnitId });
    return true;
  } catch (error) {
    console.warn("AdMob interstitial failed", error);
    return false;
  } finally {
    interstitialShowing = false;
  }
}
