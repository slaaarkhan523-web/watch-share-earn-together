import { useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { CalendarCheck, Clock, Coins, Copy, Gift, PlayCircle, Send, Zap } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useApp } from "@/lib/app-context";
import { VIEWER_RULES, coinsToPkr } from "@/lib/earning-rules";
import { canShowAd } from "@/lib/ad-rules";
import { t } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AdMobBanner, AdMobNativeCard, AdMobRewardedModal } from "@/components/AdMobComponents";
import { BottomNav } from "@/components/BottomNav";
import { AuthModal } from "@/components/AuthModal";
import { APP_NAME, appTitle } from "@/lib/brand";

export const Route = createFileRoute("/wallet")({
  head: () => ({
    meta: [
      { title: appTitle("Wallet & Fast Withdraw") },
      { name: "description", content: "Check your Sidoo Coins balance, earn daily bonuses, and withdraw to Easypaisa, JazzCash, or Bank in 10 minutes." },
      { property: "og:title", content: appTitle("Wallet & Fast Withdraw") },
      { property: "og:description", content: "Check your Sidoo Coins balance, earn daily bonuses, and withdraw to Easypaisa, JazzCash, or Bank in 10 minutes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WalletPage,
});

const WITHDRAW_STEPS = ["requested", "waiting_approval", "approved", "sending", "sent"] as const;
const STEP_LABELS: Record<string, string> = {
  requested: "Requested",
  waiting_approval: "Waiting for Admin Approval",
  approved: "Approved",
  sending: "Sending",
  sent: "Money Sent",
  rejected: "Rejected (Coins Refunded)",
};

function CountdownTimer({ approvedAt }: { approvedAt: string }) {
  const [remainingSec, setRemainingSec] = useState(600);

  useEffect(() => {
    const update = () => {
      const elapsed = Math.floor((Date.now() - new Date(approvedAt).getTime()) / 1000);
      setRemainingSec(Math.max(0, 600 - elapsed));
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [approvedAt]);

  const mins = String(Math.floor(remainingSec / 60)).padStart(2, "0");
  const secs = String(remainingSec % 60).padStart(2, "0");
  return (
    <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-sidoo-green/15 px-2.5 py-1 text-xs font-bold text-sidoo-green">
      <Clock className="h-3.5 w-3.5" />
      <span>Your money will arrive in {mins}:{secs} minutes</span>
    </div>
  );
}

function WalletPage() {
  const {
    user,
    profile,
    appSettings,
    language,
    setAuthModalOpen,
    refreshProfile,
    claimDailyCheckin,
    isVip,
  } = useApp();

  const [rewardedOpen, setRewardedOpen] = useState(false);
  const [coinsInput, setCoinsInput] = useState("");
  const [method, setMethod] = useState<"Easypaisa" | "JazzCash" | "Bank Transfer">("Easypaisa");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountTitle, setAccountTitle] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [withdraws, setWithdraws] = useState<Tables<"withdraw_requests">[]>([]);
  const [txns, setTxns] = useState<Tables<"coin_transactions">[]>([]);

  const pkrPer1000 = Number(appSettings?.coins_per_1000_pkr ?? 100);

  const loadWalletHistory = async () => {
    if (!user) return;
    const [{ data: wData }, { data: tData }] = await Promise.all([
      supabase.from("withdraw_requests").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20),
      supabase.from("coin_transactions").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(30),
    ]);
    setWithdraws(wData ?? []);
    setTxns(tData ?? []);
  };

  useEffect(() => {
    void loadWalletHistory();
  }, [user]);

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) {
      setAuthModalOpen(true);
      return;
    }
    const amount = Math.floor(Number(coinsInput));
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error("Enter a valid number of coins (even 10 Coins = 1 PKR).");
      return;
    }
    if (amount > profile.coins_balance) {
      toast.error("Insufficient coins balance.");
      return;
    }
    if (!accountNumber.trim() || !accountTitle.trim()) {
      toast.error("Please enter account number and account title.");
      return;
    }

    setSubmitting(true);
    try {
      const pkr = coinsToPkr(amount, pkrPer1000);
      const { error: wErr } = await supabase.from("withdraw_requests").insert({
        user_id: user.id,
        coins_amount: amount,
        pkr_amount: pkr,
        method,
        account_number: accountNumber.trim(),
        account_title: accountTitle.trim(),
        status: "waiting_approval",
      });
      if (wErr) throw wErr;

      await supabase
        .from("profiles")
        .update({ coins_balance: profile.coins_balance - amount })
        .eq("id", user.id);
      await supabase.from("coin_transactions").insert({
        user_id: user.id,
        amount: -amount,
        type: "withdraw_request",
        description: `Withdraw request: ${amount} Coins (${pkr} PKR) via ${method}`,
      });

      setCoinsInput("");
      setAccountNumber("");
      setAccountTitle("");
      await refreshProfile();
      await loadWalletHistory();
      toast.success("Withdraw requested! Waiting for Admin Approval.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Withdraw request failed");
    } finally {
      setSubmitting(false);
    }
  };

  const copyReferral = async () => {
    const code = profile?.referral_code ?? "SIDOO150";
    await navigator.clipboard?.writeText(`${window.location.origin}/?ref=${code}`).catch(() => {});
    toast.success(`Referral link copied! Earn +${VIEWER_RULES.referralCoins} Coins when friends watch 5 videos.`);
  };

  const balance = profile?.coins_balance ?? 0;
  const pkrValue = coinsToPkr(balance, pkrPer1000);

  return (
    <div className="mx-auto min-h-screen max-w-lg bg-background px-4 pb-40 pt-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-foreground">{APP_NAME} Wallet</h1>
        <span className="inline-flex items-center gap-1 rounded-full bg-sidoo-green/20 px-3 py-1 text-[11px] font-bold text-sidoo-green">
          <Zap className="h-3.5 w-3.5" />
          {t(language, "fastWithdrawBadge")}
        </span>
      </div>

      {/* Creator monetization entry point */}
      <Link
        to="/monetization"
        className="mt-3 flex items-center justify-between rounded-xl border border-border bg-card p-3.5 hover:border-primary/60"
      >
        <span>
          <span className="block text-sm font-semibold text-foreground">Creator Monetization</span>
          <span className="mt-0.5 block text-[11px] text-muted-foreground">
            Check your eligibility requirements and verified ad earnings
          </span>
        </span>
        <span className="text-[11px] font-semibold text-primary">Open</span>
      </Link>

      {/* Balance Card */}
      <div className="bg-sidoo-gradient mt-4 rounded-2xl p-5 text-primary-foreground shadow-xl">
        <p className="text-xs font-medium opacity-90">Available Coins Balance</p>
        <div className="mt-1 flex items-baseline gap-2">
          <Coins className="h-6 w-6" />
          <span className="text-4xl font-extrabold">{balance.toLocaleString()}</span>
          <span className="text-sm font-semibold">Coins</span>
        </div>
        <p className="mt-1 text-sm font-bold">≈ {pkrValue.toLocaleString()} PKR</p>
        <div className="mt-3 flex flex-wrap gap-2 text-[11px] opacity-90">
          <span className="rounded-full bg-background/20 px-2.5 py-0.5">1,000 Coins = {pkrPer1000} PKR</span>
          <span className="rounded-full bg-background/20 px-2.5 py-0.5">24/7 Withdraw</span>
          <span className="rounded-full bg-background/20 px-2.5 py-0.5">No Min/Max Limit</span>
        </div>
      </div>

      {/* Viewer Earning Actions */}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => void claimDailyCheckin()}
          className="flex flex-col items-start rounded-xl border border-border bg-card p-3.5 text-left hover:border-primary/60"
        >
          <CalendarCheck className="h-5 w-5 text-sidoo-gold" />
          <span className="mt-2 text-sm font-bold text-foreground">{t(language, "dailyCheckin")}</span>
          <span className="mt-0.5 text-[11px] text-muted-foreground">Day 1: 50 • Day 7: 200</span>
        </button>

        {canShowAd(appSettings, isVip, "rewarded") && <Button
          variant="outline"
          onClick={() => setRewardedOpen(true)}
          className="h-auto min-h-24 flex flex-col items-start whitespace-normal rounded-xl border border-border bg-card p-3.5 text-left hover:border-primary/60"
        >
          <PlayCircle className="h-5 w-5 text-primary" />
          <span className="mt-2 text-sm font-bold text-foreground">Watch Ad = 5 Coins</span>
          <span className="mt-0.5 text-[11px] text-muted-foreground">Max 5 ads / day = 25 Coins</span>
        </Button>}
      </div>

      <AdMobNativeCard />
      <div className="mt-3 flex items-center justify-between rounded-xl border border-border bg-card p-3.5">
        <div className="flex items-center gap-2.5">
          <Gift className="h-5 w-5 text-sidoo-cyan" />
          <div>
            <p className="text-xs font-bold text-foreground">Refer a Friend (+150 Coins)</p>
            <p className="text-[11px] text-muted-foreground">Friend installs & watches 5 videos</p>
          </div>
        </div>
        <Button size="sm" variant="secondary" onClick={() => void copyReferral()}>
          <Copy className="mr-1 h-3.5 w-3.5" /> Copy
        </Button>
      </div>

      {/* Withdraw Form */}
      <form onSubmit={handleWithdraw} className="mt-5 space-y-3 rounded-2xl border border-border bg-card p-4">
        <h2 className="text-base font-bold text-foreground">Withdraw Money</h2>
        <p className="text-xs text-muted-foreground">{t(language, "noMinLimit")}</p>

        <div className="grid grid-cols-3 gap-2">
          {(["Easypaisa", "JazzCash", "Bank Transfer"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMethod(m)}
              className={`rounded-lg py-2 text-xs font-bold transition-colors ${
                method === m ? "bg-sidoo-gradient text-primary-foreground" : "bg-secondary text-muted-foreground"
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        <Input
          type="number"
          min={1}
          placeholder="Coins to withdraw (e.g. 10 Coins = 1 PKR)"
          value={coinsInput}
          onChange={(e) => setCoinsInput(e.target.value)}
          required
        />
        {Number(coinsInput) > 0 && (
          <p className="text-xs font-semibold text-sidoo-green">
            You will receive: {coinsToPkr(Number(coinsInput), pkrPer1000)} PKR
          </p>
        )}
        <Input
          placeholder="Account Number / IBAN (e.g. 03001234567)"
          value={accountNumber}
          onChange={(e) => setAccountNumber(e.target.value)}
          required
        />
        <Input
          placeholder="Account Title (Full Name)"
          value={accountTitle}
          onChange={(e) => setAccountTitle(e.target.value)}
          required
        />
        {!user && <input type="hidden" name="auth" value="login" />}
        <Button
          type="submit"
          formAction={user ? undefined : "?auth=login"}
          formMethod={user ? undefined : "get"}
          formNoValidate={!user}
          disabled={submitting}
          className="bg-sidoo-gradient w-full font-bold text-primary-foreground"
        >
          <Send className="mr-2 h-4 w-4" />
          {submitting ? "Submitting..." : t(language, "withdrawNow")}
        </Button>
      </form>

      {/* Withdraw History */}
      <div className="mt-6 space-y-3">
        <h2 className="text-base font-bold text-foreground">Withdraw History</h2>
        {withdraws.length === 0 ? (
          <p className="rounded-xl border border-border bg-card p-4 text-center text-xs text-muted-foreground">
            No withdrawal requests yet.
          </p>
        ) : (
          withdraws.map((w) => {
            const stepIndex = WITHDRAW_STEPS.indexOf(w.status as (typeof WITHDRAW_STEPS)[number]);
            return (
              <div key={w.id} className="rounded-xl border border-border bg-card p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-foreground">
                    {w.coins_amount} Coins ({w.pkr_amount} PKR)
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      w.status === "sent"
                        ? "bg-sidoo-green/20 text-sidoo-green"
                        : w.status === "rejected"
                          ? "bg-destructive/20 text-destructive"
                          : "bg-sidoo-gold/20 text-sidoo-gold"
                    }`}
                  >
                    {STEP_LABELS[w.status] ?? w.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {w.method} • {w.account_number} ({w.account_title})
                </p>
                {w.status !== "rejected" && (
                  <div className="mt-2 flex gap-1">
                    {WITHDRAW_STEPS.map((s, i) => (
                      <div
                        key={s}
                        className={`h-1.5 flex-1 rounded-full ${
                          i <= stepIndex ? "bg-sidoo-green" : "bg-secondary"
                        }`}
                      />
                    ))}
                  </div>
                )}
                {(w.status === "approved" || w.status === "sending") && w.approved_at && (
                  <CountdownTimer approvedAt={w.approved_at} />
                )}
                {w.status === "rejected" && w.rejection_reason && (
                  <p className="mt-2 text-xs text-destructive">Reason: {w.rejection_reason}</p>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Earning History */}
      <div className="mt-6 space-y-2">
        <h2 className="text-base font-bold text-foreground">Earning History</h2>
        {txns.length === 0 ? (
          <p className="rounded-xl border border-border bg-card p-4 text-center text-xs text-muted-foreground">
            Watch videos or check in daily to start earning coins!
          </p>
        ) : (
          txns.map((tx) => (
            <div key={tx.id} className="flex items-center justify-between rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs">
              <span className="text-foreground">{tx.description}</span>
              <span className={`font-bold ${tx.amount >= 0 ? "text-sidoo-green" : "text-destructive"}`}>
                {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}
              </span>
            </div>
          ))
        )}
      </div>

      <AdMobRewardedModal
        open={rewardedOpen}
        onClose={() => setRewardedOpen(false)}

      />
      <div className="fixed inset-x-0 bottom-16 z-30 mx-auto max-w-lg px-2 pb-1"><AdMobBanner placement="Wallet" /></div>
      <BottomNav />
      <AuthModal />
    </div>
  );
}