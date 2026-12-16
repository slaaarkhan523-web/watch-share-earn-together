import { useEffect, useRef } from "react";
import { useApp } from "@/lib/app-context";
import { adUnitId, canShowAd, safeAdUrl } from "@/lib/ad-rules";
import {
  hideNativeBanner,
  isNativeAdMobPlatform,
  showNativeBanner,
  showNativeInterstitial,
} from "@/lib/admob-native";

// AdMob is native-only. Never simulate an impression or a rewarded completion in a browser.
export function AdMobBanner({
  placement,
}: {
  placement: "Home Feed" | "Wallet" | "Coins" | "Chat List" | "Profile" | "Search";
}) {
  const { appSettings, isVip } = useApp();
  const native = isNativeAdMobPlatform();
  const eligible = canShowAd(appSettings, isVip, "banner");
  const adId = adUnitId(appSettings, "banner");
  useEffect(() => {
    if (!native) return;
    if (!eligible || !adId) {
      void hideNativeBanner(placement);
      return;
    }
    void showNativeBanner(adId, placement);
    return () => {
      void hideNativeBanner(placement);
    };
  }, [native, eligible, adId, placement]);
  if (native || !eligible || !appSettings?.custom_banner_enabled) return null;
  const photo = safeAdUrl(appSettings.custom_banner_photo);
  const link = safeAdUrl(appSettings.custom_banner_link);
  if (!photo || !link) return null;
  return (
    <a
      href={link}
      target="_blank"
      rel="noopener noreferrer sponsored"
      aria-label={`Sponsored banner — ${placement}`}
      className="relative block h-14 overflow-hidden rounded-lg border border-border bg-card"
    >
      <img
        src={photo}
        alt="Sponsored"
        className="h-full w-full object-contain"
        onError={(e) => {
          e.currentTarget.hidden = true;
        }}
      />
      <span className="absolute left-1 top-1 bg-background/90 px-1 text-[10px] text-muted-foreground">
        Sponsored
      </span>
    </a>
  );
}

export function AdMobInterstitialModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { appSettings, isVip } = useApp();
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);
  const eligible = canShowAd(appSettings, isVip, "interstitial");
  const adId = adUnitId(appSettings, "interstitial");
  useEffect(() => {
    if (!open || !isNativeAdMobPlatform()) return;
    if (!eligible || !adId) {
      closeRef.current();
      return;
    }
    void showNativeInterstitial(adId).finally(() => closeRef.current());
  }, [open, eligible, adId]);
  return null;
}

export function AdMobNativeCard() {
  // Reserved earning-page placement until a native unit is configured.
  return null;
}
