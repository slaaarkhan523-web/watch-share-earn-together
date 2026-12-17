import { useEffect, useRef } from "react";
import { useApp } from "@/lib/app-context";
import { adUnitId, canShowAd, withinAppStart } from "@/lib/ad-rules";
import { isNativeAdMobPlatform, showNativeAppOpen } from "@/lib/admob-native";

export function AppOpenAd() {
  const { appSettings, isVip, loading } = useApp();
  const startedAt = useRef<number | null>(null);
  const interacted = useRef(false);
  const eligible = !loading && canShowAd(appSettings, isVip, "app_open");
  const adId = adUnitId(appSettings, "app_open");
  useEffect(() => {
    startedAt.current ??= Date.now();
    const markInteraction = () => { interacted.current = true; };
    document.addEventListener("pointerdown", markInteraction, { capture: true });
    document.addEventListener("keydown", markInteraction, { capture: true });
    return () => {
      document.removeEventListener("pointerdown", markInteraction, { capture: true });
      document.removeEventListener("keydown", markInteraction, { capture: true });
    };
  }, []);
  useEffect(() => {
    if (!eligible || !adId || !isNativeAdMobPlatform()) return;
    let cancelled = false;
    const canPresent = () => !cancelled && document.visibilityState === "visible" &&
      withinAppStart(startedAt.current ?? Date.now(), Date.now(), interacted.current) &&
      !document.querySelector('[role="dialog"], [role="alertdialog"], .fixed.inset-0.z-50:has(form)');
    void showNativeAppOpen(adId, canPresent);
    return () => { cancelled = true; };
  }, [eligible, adId]);
  return null;
}