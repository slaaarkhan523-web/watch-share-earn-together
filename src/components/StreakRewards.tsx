import { useEffect, useState } from "react";
import { CalendarCheck, PlayCircle } from "lucide-react";
import { useApp } from "@/lib/app-context";
import { VIEWER_RULES, getCheckinReward } from "@/lib/earning-rules";
import { effectiveStreak } from "@/lib/boost-rules";
import { adUnitId, canShowAd } from "@/lib/ad-rules";
import { Button } from "@/components/ui/button";
import { AdMobRewardedModal } from "@/components/AdMobComponents";

export function StreakRewards() {
  const { profile, appSettings, isVip, claimDailyCheckin } = useApp(); const [adOpen, setAdOpen] = useState(false); const [busy, setBusy] = useState(false); const [now, setNow] = useState<Date | null>(null);
  useEffect(() => { setNow(new Date()); const id = window.setInterval(() => setNow(new Date()), 60000); return () => window.clearInterval(id); }, []);
  const streak = now ? effectiveStreak(profile?.last_checkin_date ?? null, profile?.checkin_streak ?? 0, now) : 0;
  const claimed = now ? profile?.last_checkin_date === now.toISOString().slice(0, 10) : false;
  return <section className="mt-5 space-y-3 rounded-2xl border border-border bg-card p-4"><h3 className="flex items-center gap-2 text-base font-bold"><CalendarCheck className="h-5 w-5 text-sidoo-gold" />Streaks</h3><p className="text-xs text-muted-foreground">Current streak: {streak} days · Resets after a missed day · Claims reset at midnight UTC.</p><div className="grid grid-cols-7 gap-1">{VIEWER_RULES.checkinRewards.map((coins, i) => <div key={i} className={`rounded-lg p-1.5 text-center text-[10px] ${streak > i ? "bg-sidoo-gold/20 text-sidoo-gold" : "bg-secondary text-muted-foreground"}`}><p>Day {i+1}</p><p className="font-bold">{coins}</p></div>)}</div><p className="text-[11px] text-muted-foreground">Day 8 onwards: 500 Coins daily. Watching videos does not affect your streak.</p><Button className="bg-sidoo-gradient w-full font-bold text-primary-foreground" disabled={busy || claimed || !now} onClick={() => { setBusy(true); void claimDailyCheckin().finally(() => setBusy(false)); }}>{busy ? "Claiming…" : claimed ? "Claimed Today" : `CLAIM +${getCheckinReward(streak+1)} Coins`}</Button>{canShowAd(appSettings, isVip, "rewarded") && adUnitId(appSettings, "rewarded") && <Button variant="outline" className="w-full" onClick={() => setAdOpen(true)}><PlayCircle className="h-4 w-4" />Watch Ad - Get 50 Coins</Button>}<p className="text-[11px] text-muted-foreground">Full verified ad: 50 Coins · Skip: 0 · Max 10 ads / 500 Coins daily. Android coins arrive after AdMob verification; website rewards are unavailable.</p><AdMobRewardedModal open={adOpen} onClose={() => setAdOpen(false)} /></section>;
}
