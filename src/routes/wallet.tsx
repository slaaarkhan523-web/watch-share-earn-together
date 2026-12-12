import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Coins, DollarSign, Zap } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useApp } from "@/lib/app-context";
import { Button } from "@/components/ui/button";
import { AdMobBanner } from "@/components/AdMobComponents";
import { BottomNav } from "@/components/BottomNav";
import { AuthModal } from "@/components/AuthModal";
import { CashWithdrawForm, EarningCenter, useEarningOverview } from "@/components/EarningCenter";
import { StreakRewards } from "@/components/StreakRewards";
import { getEarningAnalytics } from "@/lib/earning.functions";

export const Route = createFileRoute("/wallet")({
  head: () => ({ meta: [
    { title: "Wallet & Cash Earnings — Sidoo" },
    { name: "description", content: "Use coins for boosts and withdraw eligible verified-ad cash earnings via JazzCash, Easypaisa, or Bank." },
    { property: "og:title", content: "Wallet & Cash Earnings — Sidoo" },
    { property: "og:description", content: "Coins are for in-app use only. Cash withdrawals require earning unlock and admin approval." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }), component: WalletPage,
});
const STEP_LABELS: Record<string, string> = { pending: "Pending", requested: "Pending", waiting_approval: "Pending", approved: "Approved", sending: "Sending", sent: "Sent", rejected: "Rejected" };

function useEarningAnalytics() {
  const { user } = useApp();
  const fn = useServerFn(getEarningAnalytics);
  return useQuery({ queryKey: ["earning-analytics", user?.id], queryFn: () => fn(), enabled: Boolean(user), refetchInterval: user ? 15000 : false });
}

function WalletPage() {
  const { user, profile, setAuthModalOpen } = useApp();
  const earning = useEarningOverview();
  const analytics = useEarningAnalytics();
  const [withdraws, setWithdraws] = useState<Tables<"withdraw_requests">[]>([]);
    const [historyError, setHistoryError] = useState(false);
  const loadHistory = async () => {
    if (!user) { setWithdraws([]); return; }
    const w = await supabase.from("withdraw_requests").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20);
    setHistoryError(Boolean(w.error)); setWithdraws(w.data ?? []);
  };
  useEffect(() => { void loadHistory(); }, [user, earning.data?.pendingUsd]);
  const totalCoinsEarned = analytics.data?.totalCoinsEarned ?? profile?.total_earned_coins ?? 0;
  return <div className="mx-auto min-h-screen max-w-lg bg-background px-4 pb-40 pt-5">
    <div className="flex items-center justify-between"><h1 className="text-2xl font-extrabold text-foreground">Sidoo Wallet</h1><span className="inline-flex items-center gap-1 rounded-full bg-sidoo-green/20 px-3 py-1 text-[11px] font-bold text-sidoo-green"><Zap className="h-3.5 w-3.5" />FAST WITHDRAW</span></div>

    <div className="mt-4 grid grid-cols-2 gap-3">
      <section aria-label="Earnings" className="bg-wallet-earnings rounded-2xl p-4 text-wallet-earnings-foreground shadow-lg">
        <div className="flex items-center gap-2"><DollarSign className="h-5 w-5" /><p className="text-xs font-bold uppercase tracking-wide">Earnings</p></div>
        <p className="mt-4 text-3xl font-extrabold">${(earning.data?.displayCashUsd ?? 0).toFixed(2)}</p>
        <p className="mt-1 text-[11px] font-semibold opacity-90">Cash balance</p>
      </section>
      <section aria-label="Coins" className="bg-wallet-coins rounded-2xl p-4 text-wallet-coins-foreground shadow-lg">
        <div className="flex items-center gap-2"><Coins className="h-5 w-5" /><p className="text-xs font-bold uppercase tracking-wide">Coins</p></div>
        <p className="mt-4 text-3xl font-extrabold">{(profile?.coins_balance ?? 0).toLocaleString()}</p>
        <p className="mt-1 text-[11px] font-semibold opacity-90">In-app balance</p>
      </section>
    </div>
    <p className="mt-2 text-[11px] font-bold text-muted-foreground">Coins are only for boosts and in-app use. Never cash, never withdrawable.</p>

    <section aria-label="Analytics" className="mt-4 rounded-2xl border border-border bg-card p-4">
      <h2 className="text-base font-bold text-foreground">Analytics</h2>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-sidoo-green/15 p-3">
          <DollarSign className="h-4 w-4 text-sidoo-green" />
          <p className="mt-2 text-[11px] font-semibold leading-tight text-muted-foreground">Today's Earnings</p>
          <p className="mt-1 text-base font-extrabold text-sidoo-green">${(analytics.data?.todayUsd ?? 0).toFixed(2)}</p>
        </div>
        <div className="rounded-xl bg-sidoo-cyan/15 p-3">
          <CalendarDays className="h-4 w-4 text-sidoo-cyan" />
          <p className="mt-2 text-[11px] font-semibold leading-tight text-muted-foreground">This Week</p>
          <p className="mt-1 text-base font-extrabold text-sidoo-cyan">${(analytics.data?.weekUsd ?? 0).toFixed(2)}</p>
        </div>
        <div className="rounded-xl bg-sidoo-gold/15 p-3">
          <Coins className="h-4 w-4 text-sidoo-gold" />
          <p className="mt-2 text-[11px] font-semibold leading-tight text-muted-foreground">Total Coins Earned</p>
          <p className="mt-1 text-base font-extrabold text-sidoo-gold">{totalCoinsEarned.toLocaleString()}</p>
        </div>
      </div>
    </section>

    {user && <StreakRewards />}
    {!user ? <div className="mt-4 rounded-2xl border border-border bg-card p-4 text-center"><p className="text-sm">Sign in to view earnings</p><Button className="bg-sidoo-gradient mt-3 text-primary-foreground" onClick={() => setAuthModalOpen(true)}>Sign In / Create Account</Button></div> : <><CashWithdrawForm onDone={() => void loadHistory()} /><EarningCenter /></>}

    <section className="mt-6 space-y-3"><h2 className="text-base font-bold">Withdraw History</h2>{historyError && <Button variant="outline" onClick={() => void loadHistory()}>Retry history</Button>}{withdraws.length === 0 ? <p className="rounded-xl border border-border bg-card p-4 text-center text-xs text-muted-foreground">No withdrawal requests yet.</p> : withdraws.map(w => <div key={w.id} className="rounded-xl border border-border bg-card p-3.5"><div className="flex items-center justify-between"><span className="text-sm font-bold">{Number(w.usd_amount) > 0 ? `$${Number(w.usd_amount).toFixed(2)} (Rs. ${w.pkr_amount})` : `Legacy request: ${w.coins_amount} Coins`}</span><span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${w.status === "approved" || w.status === "sent" ? "bg-sidoo-green/20 text-sidoo-green" : w.status === "rejected" ? "bg-destructive/20 text-destructive" : "bg-sidoo-gold/20 text-sidoo-gold"}`}>{STEP_LABELS[w.status] ?? w.status}</span></div><p className="mt-1 text-xs text-muted-foreground">{w.method} • {w.account_number} ({w.account_title})</p><p className="mt-1 text-[11px] text-muted-foreground">{new Date(w.created_at).toLocaleDateString()}</p>{Number(w.usd_amount) === 0 && <p className="mt-2 text-[11px] text-muted-foreground">Historical record only. New coin withdrawals are unavailable.</p>}{w.rejection_reason && <p className="mt-2 text-xs text-destructive">Reason: {w.rejection_reason}</p>}</div>)}</section>
    <div className="fixed inset-x-0 bottom-16 z-30 mx-auto max-w-lg px-2 pb-1"><AdMobBanner placement="Wallet" /></div><BottomNav /><AuthModal />
  </div>;
}
