import { useEffect, useRef, useState } from "react";
import type { NativeAdFeed } from "@capacitor-community/admob";
import { useApp } from "@/lib/app-context";
import { adUnitId, canShowAd } from "@/lib/ad-rules";
import { createNativeAdFeed } from "@/lib/admob-native";

export function useNativeFeedAds(overlayOpen: boolean) {
  const { appSettings, isVip, loading } = useApp();
  const eligible = !loading && canShowAd(appSettings, isVip, "native");
  const adId = adUnitId(appSettings, "native");
  const [feed, setFeed] = useState<NativeAdFeed | null>(null);
  useEffect(() => {
    if (!eligible || !adId) return;
    let cancelled = false;
    let manager: NativeAdFeed | null = null;
    void createNativeAdFeed(adId).then(async (created) => {
      if (cancelled) { await created?.destroy().catch(() => {}); return; }
      manager = created;
      setFeed(created);
    });
    return () => {
      cancelled = true;
      setFeed(null);
      void manager?.destroy().catch(() => {});
    };
  }, [eligible, adId]);
  useEffect(() => {
    if (!feed) return;
    let previouslyCovered: boolean | null = null;
    const sync = () => {
      const covered = overlayOpen || document.visibilityState !== "visible" ||
        Boolean(document.querySelector('[role="dialog"], [role="alertdialog"], .fixed.inset-0.z-50'));
      if (covered === previouslyCovered) return;
      previouslyCovered = covered;
      if (covered) void feed.pause().catch(() => {});
      else feed.resume();
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { childList: true, subtree: true });
    document.addEventListener("visibilitychange", sync);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", sync); };
  }, [feed, overlayOpen]);
  return eligible ? feed : null;
}

export function NativeFeedAd({ feed, slotKey }: { feed: NativeAdFeed; slotKey: string }) {
  const slot = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = slot.current;
    if (!element) return;
    feed.attach(slotKey, element);
    return () => feed.detach(element);
  }, [feed, slotKey]);
  return (
    <div className="snap-feed-item flex h-[calc(100svh-4rem)] w-full items-center justify-center bg-background px-4" aria-label="Sponsored ad">
      <div ref={slot} data-testid="native-ad-slot" data-slot-key={slotKey} className="h-[60%] min-h-[320px] w-full max-w-lg" />
    </div>
  );
}