import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Coins, Zap } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useApp } from "@/lib/app-context";
import { Button } from "@/components/ui/button";
import { AdMobBanner } from "@/components/AdMobComponents";
import { BottomNav } from "@/components/BottomNav";
import { AuthModal } from "@/components/AuthModal";
import { CashWithdrawForm, EarningCenter, useEarningOverview } from "@/components/EarningCenter";
import { EarningStatusBanner } from "@/components/EarningStatusBanner";
import { StreakRewards } from "@/components/StreakRewards";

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
function WalletPage() {
  const { user, profile, setAuthModalOpen } = useApp();
  const earning = useEarningOverview();
  const [withdraws, setWithdraws] = useState<Tables<"withdraw_requests">[]>([]);
  const [txns, setTxns] = useState<Tables<"coin_transactions">[]>([]);
  const [historyError, setHistoryError] = useState(false);
  const loadHistory = async () => {
    if (!user) { setWithdraws([]); setTxns([]); return; }
    const [w, t] = await Promise.all([
      supabase.from("withdraw_requests").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20),
      supabase.from("coin_transactions").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(30),
    ]);
    setHistoryError(Boolean(w.error || t.error)); setWithdraws(w.data ?? []); setTxns(t.data ?? []);
  };
  useEffect(() => { void loadHistory(); }, [user, earning.data?.pendingUsd]);
  return <div className="mx-auto min-h-screen max-w-lg bg-background px-4 pb-40 pt-5">
    <div className="flex items-center justify-between"><h1 className="text-2xl font-extrabold text-foreground">Sidoo Wallet</h1><span className="inline-flex items-center gap-1 rounded-full bg-sidoo-green/20 px-3 py-1 text-[11px] font-bold text-sidoo-green"><Zap className="h-3.5 w-3.5" />FAST WITHDRAW</span></div>
    <EarningStatusBanner className="mt-4" />
    <div className="bg-sidoo-gradient mt-4 rounded-2xl p-5 text-primary-foreground shadow-xl"><p className="text-xs font-medium opacity-90">In-App Coins Balance</p><div className="mt-1 flex items-baseline gap-2"><Coins className="h-6 w-6" /><span className="text-4xl font-extrabold">{(profile?.coins_balance ?? 0).toLocaleString()}</span><span className="text-sm font-semibold">Coins</span></div><p className="mt-2 text-xs font-bold">Coins are only for boosts and in-app use. Never cash, never withdrawable.</p></div>
    <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl border border-border bg-card p-4"><div><p className="text-xs text-muted-foreground">Cash Earnings Balance</p><p className="mt-1 text-2xl font-extrabold text-sidoo-green">${(earning.data?.displayCashUsd ?? 0).toFixed(2)}</p></div><div><p className="text-xs text-muted-foreground">Available Cash</p><p className="mt-1 text-xl font-bold">${(earning.data?.availableCashUsd ?? 0).toFixed(2)}</p><p className="mt-1 text-[11px] text-muted-foreground">Pending: ${(earning.data?.pendingUsd ?? 0).toFixed(2)}</p></div></div>
    {!user ? <div className="mt-5 rounded-2xl border border-border bg-card p-5 text-center"><p className="text-sm">Sign in to view earnings and claim coins</p><Button className="mt-3" onClick={() => setAuthModalOpen(true)}>Sign In / Create Account</Button></div> : <><StreakRewards /><CashWithdrawForm onDone={() => void loadHistory()} /><EarningCenter /></>}
    <section className="mt-6 space-y-3"><h2 className="text-base font-bold">Withdraw History</h2>{historyError && <Button variant="outline" onClick={() => void loadHistory()}>Retry history</Button>}{withdraws.length === 0 ? <p className="rounded-xl border border-border bg-card p-4 text-center text-xs text-muted-foreground">No withdrawal requests yet.</p> : withdraws.map(w => <div key={w.id} className="rounded-xl border border-border bg-card p-3.5"><div className="flex items-center justify-between"><span className="text-sm font-bold">{Number(w.usd_amount) > 0 ? `$${Number(w.usd_amount).toFixed(2)} (Rs. ${w.pkr_amount})` : `Legacy request: ${w.coins_amount} Coins`}</span><span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${w.status === "approved" || w.status === "sent" ? "bg-sidoo-green/20 text-sidoo-green" : w.status === "rejected" ? "bg-destructive/20 text-destructive" : "bg-sidoo-gold/20 text-sidoo-gold"}`}>{STEP_LABELS[w.status] ?? w.status}</span></div><p className="mt-1 text-xs text-muted-foreground">{w.method} • {w.account_number} ({w.account_title})</p><p className="mt-1 text-[11px] text-muted-foreground">{new Date(w.created_at).toLocaleDateString()}</p>{Number(w.usd_amount) === 0 && <p className="mt-2 text-[11px] text-muted-foreground">Historical record only. New coin withdrawals are unavailable.</p>}{w.rejection_reason && <p className="mt-2 text-xs text-destructive">Reason: {w.rejection_reason}</p>}</div>)}</section>
    <section className="mt-6 space-y-2"><h2 className="text-base font-bold">In-App Coins History</h2>{txns.length === 0 ? <p className="rounded-xl border border-border bg-card p-4 text-center text-xs text-muted-foreground">Claim your streak or complete a verified ad to earn in-app coins.</p> : txns.map(tx => <div key={tx.id} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs"><span>{tx.description}</span><span className={`shrink-0 font-bold ${tx.amount >= 0 ? "text-sidoo-green" : "text-destructive"}`}>{tx.amount >= 0 ? "+" : ""}{tx.amount} Coins</span></div>)}</section>
    <div className="fixed inset-x-0 bottom-16 z-30 mx-auto max-w-lg px-2 pb-1"><AdMobBanner placement="Wallet" /></div><BottomNav /><AuthModal />
  </div>;
}
