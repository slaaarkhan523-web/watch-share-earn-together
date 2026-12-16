import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useApp } from "@/lib/app-context";
import { adUnitId, canShowAd, safeAdUrl } from "@/lib/ad-rules";
import {
  hideNativeBanner,
  isNativeAdMobPlatform,
  showNativeBanner,
  showNativeInterstitial,
  showNativeRewarded,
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

export function AdMobRewardedModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { appSettings, isVip, user, setAuthModalOpen } = useApp();
  const closeRef = useRef(onClose);
  const running = useRef(false);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);
  const eligible = canShowAd(appSettings, isVip, "rewarded");
  const adId = adUnitId(appSettings, "rewarded");
  useEffect(() => {
    if (!open || !isNativeAdMobPlatform() || running.current) return;
    if (!eligible || !adId) {
      closeRef.current();
      return;
    }
    if (!user) {
      closeRef.current();
      setAuthModalOpen(true);
      return;
    }
    running.current = true;
    void showNativeRewarded(adId, user.id)
      .then((result) => {
        if (result === "earned")
          toast.info("Ad completed. Your 50 Coins will appear after AdMob verification.");
        else if (result === "dismissed") toast.info("Ad closed. No coins earned.");
        else toast.error("Ad is not available right now. Please try again.");
      })
      .finally(() => {
        running.current = false;
        closeRef.current();
      });
  }, [open, eligible, adId, user, setAuthModalOpen]);
  if (!open || !eligible || !adId || isNativeAdMobPlatform()) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reward-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 p-4"
    >
      <div className="w-full max-w-sm rounded-lg border border-border bg-card p-5">
        <div className="flex items-center justify-between">
          <h2 id="reward-title" className="font-bold text-foreground">
            Watch Ad - Get 50 Coins
          </h2>
          <Button variant="ghost" size="icon" aria-label="Close" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          AdMob ads are unavailable on the website. No coins are credited without a verified ad
          completion.
        </p>
        <p className="mt-2 text-xs text-muted-foreground">Daily maximum: 10 ads · 500 Coins</p>
        <Button className="mt-4 w-full" onClick={onClose}>
          Close
        </Button>
      </div>
    </div>
  );
}

export function AdMobNativeCard() {
  // Reserved earning-page placement until a native unit is configured.
  return null;
}
