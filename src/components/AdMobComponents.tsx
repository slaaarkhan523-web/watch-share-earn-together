import { useEffect, useState } from "react";
import { Coins, ExternalLink, Play, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useApp } from "@/lib/app-context";

export function AdMobBanner({ placement }: { placement: "Home Feed" | "Profile" | "Search" }) {
  const { appSettings } = useApp();
  const unitId = appSettings?.admob_banner_id ?? "ca-app-pub-3940256099942544/6300978111";

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card/95 px-3 py-2 text-xs">
      <div className="flex items-center gap-2 min-w-0">
        <span className="shrink-0 rounded bg-sidoo-gold/20 px-1.5 py-0.5 text-[10px] font-bold text-sidoo-gold">
          AdMob Test
        </span>
        <div className="truncate">
          <p className="truncate font-medium text-foreground">Sponsored Banner • {placement}</p>
          <p className="truncate text-[10px] text-muted-foreground">{unitId}</p>
        </div>
      </div>
      <span className="shrink-0 inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-1 text-[10px] font-semibold text-foreground">
        Visit <ExternalLink className="h-3 w-3" />
      </span>
    </div>
  );
}

export function AdMobInterstitialModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { appSettings } = useApp();
  const [countdown, setCountdown] = useState(3);

  useEffect(() => {
    if (!open) return;
    setCountdown(3);
    const id = window.setInterval(() => {
      setCountdown((c) => (c > 0 ? c - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 text-center">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span className="rounded bg-sidoo-gold/20 px-2 py-0.5 font-bold text-sidoo-gold">
            AdMob Interstitial (Test)
          </span>
          <button
            type="button"
            disabled={countdown > 0}
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-foreground disabled:opacity-50"
          >
            {countdown > 0 ? `Close in ${countdown}s` : <><X className="h-3.5 w-3.5" /> Close</>}
          </button>
        </div>
        <div className="bg-sidoo-gradient mx-auto my-6 flex h-20 w-20 items-center justify-center rounded-2xl">
          <ShieldCheck className="h-10 w-10 text-primary-foreground" />
        </div>
        <h3 className="text-lg font-bold text-foreground">Ad Revenue Funds Sidoo Rewards</h3>
        <p className="mt-2 text-xs text-muted-foreground">
          Shown every 3 videos. Real AdMob revenue is shared 60% with creators and viewer reward pools.
        </p>
        <p className="mt-3 truncate rounded bg-secondary px-2 py-1 font-mono text-[10px] text-muted-foreground">
          {appSettings?.admob_interstitial_id ?? "ca-app-pub-3940256099942544/1033173712"}
        </p>
      </div>
    </div>
  );
}

export function AdMobRewardedModal({
  open,
  onClose,
  onRewardEarned,
}: {
  open: boolean;
  onClose: () => void;
  onRewardEarned: () => Promise<void>;
}) {
  const { appSettings } = useApp();
  const [secondsLeft, setSecondsLeft] = useState(5);
  const [claiming, setClaiming] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSecondsLeft(5);
    const id = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [open]);

  if (!open) return null;

  const handleClaim = async () => {
    setClaiming(true);
    await onRewardEarned();
    setClaiming(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 text-center">
        <div className="flex items-center justify-between text-xs">
          <span className="rounded bg-sidoo-gold/20 px-2 py-0.5 font-bold text-sidoo-gold">
            Rewarded Ad (Test)
          </span>
          <button type="button" onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mx-auto my-5 flex h-16 w-16 items-center justify-center rounded-full bg-sidoo-gold/20 text-sidoo-gold">
          <Coins className="h-8 w-8" />
        </div>
        <h3 className="text-xl font-bold text-foreground">Earn +30 Coins</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Watch the complete rewarded ad to receive 30 Coins directly in your Sidoo Wallet.
        </p>
        <p className="mt-3 truncate rounded bg-secondary px-2 py-1 font-mono text-[10px] text-muted-foreground">
          {appSettings?.admob_rewarded_id ?? "ca-app-pub-3940256099942544/5224354917"}
        </p>
        <div className="mt-5">
          {secondsLeft > 0 ? (
            <Button disabled className="w-full">
              <Play className="mr-2 h-4 w-4" /> Watching Ad... {secondsLeft}s
            </Button>
          ) : (
            <Button
              onClick={handleClaim}
              disabled={claiming}
              className="bg-sidoo-gradient w-full font-bold text-primary-foreground"
            >
              {claiming ? "Crediting..." : "Claim +30 Coins"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export function AdMobNativeCard() {
  const { appSettings } = useApp();
  return (
    <div className="snap-feed-item relative flex h-full w-full flex-col items-center justify-center bg-card px-6 text-center">
      <span className="rounded-full bg-sidoo-gold/20 px-3 py-1 text-xs font-bold text-sidoo-gold">
        Sponsored • AdMob Native Ad (Every 5 Videos)
      </span>
      <h3 className="mt-4 text-2xl font-extrabold text-foreground">Real AdMob Revenue Sharing</h3>
      <p className="mt-2 max-w-xs text-sm text-muted-foreground">
        Creators receive 60% of ad revenue on their videos. Viewers earn coins every day with 10-minute fast withdrawal.
      </p>
      <p className="mt-4 rounded-lg bg-secondary px-3 py-1.5 font-mono text-[11px] text-muted-foreground">
        {appSettings?.admob_native_id ?? "ca-app-pub-3940256099942544/2247696110"}
      </p>
      <p className="mt-6 text-xs text-muted-foreground">Swipe up to continue watching</p>
    </div>
  );
}