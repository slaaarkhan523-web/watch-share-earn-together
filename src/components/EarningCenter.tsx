import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BadgeCheck, Copy, LockKeyhole, Send, Users } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/app-context";
import { getEarningOverview, requestCashWithdrawal } from "@/lib/earning.functions";
import { MIN_WITHDRAW_USD, usdToPkr } from "@/lib/earning-rules";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { EarningStatusBanner } from "@/components/EarningStatusBanner";
import { shareSidoo } from "@/lib/sidoo-share";
import { ReferralStatus } from "@/components/ReferralStatus";

export function useEarningOverview() {
  const { user } = useApp();
  const fn = useServerFn(getEarningOverview);
  return useQuery({ queryKey: ["earning-overview", user?.id], queryFn: () => fn(), enabled: Boolean(user), refetchInterval: user ? 15000 : false });
}

const usd = (n: number) => `$${n.toFixed(2)}`;

export function EarningCenter() {
  const { profile } = useApp();
  const query = useEarningOverview();
  const copy = async () => {
    try {
      const result = await shareSidoo(profile?.referral_code ? `Referral code: ${profile.referral_code}` : undefined);
      if (result !== "cancelled") toast.success(result === "copied" ? "Sidoo invite copied" : "Sidoo invite shared");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not share invite"); }
  };
  return (
    <div className="mt-5 space-y-3 rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-bold text-foreground">Creator Earning Center</h3>
        {query.data?.unlocked ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sidoo-green/20 px-2.5 py-0.5 text-[11px] font-bold text-sidoo-green"><BadgeCheck className="h-3.5 w-3.5" /> Earning Unlocked</span>
        ) : (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-bold text-muted-foreground"><LockKeyhole className="h-3.5 w-3.5" /> Locked</span>
        )}
      </div>
      <EarningStatusBanner />
      {query.isPending ? <p className="text-xs text-muted-foreground">Loading progress…</p> : query.isError ? (
        <Button size="sm" variant="secondary" onClick={() => void query.refetch()}>Retry loading progress</Button>
      ) : (
        <>
          {query.data.unlock.items.map((item) => (
            <div key={item.key} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-foreground">{item.label}</span>
                <span className={`font-bold ${item.met ? "text-sidoo-green" : "text-muted-foreground"}`}>{item.current.toLocaleString()}/{item.target.toLocaleString()}</span>
              </div>
              <Progress value={item.percent} className="h-2" />
            </div>
          ))}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-secondary p-3"><p className="text-muted-foreground">Cash earnings</p><p className="mt-0.5 text-lg font-extrabold text-sidoo-green">{usd(query.data.displayCashUsd)}</p></div>
            <div className="rounded-xl bg-secondary p-3"><p className="text-muted-foreground">Verified ad views</p><p className="mt-0.5 text-lg font-extrabold text-foreground">{query.data.totalAdViews.toLocaleString()}</p></div>
          </div>
          <p className="text-[11px] text-muted-foreground">Cash comes only from verified ad views on your own videos after earning unlocks. Coins are for in-app use only; video views count toward unlocking.</p>
          <div className="flex items-center justify-between gap-2 rounded-xl bg-secondary p-3">
            <div className="min-w-0"><p className="text-xs text-muted-foreground">Your referral code</p><p className="truncate font-bold text-foreground">{profile?.referral_code ?? "—"}</p></div>
            <Button size="sm" variant="outline" disabled={!profile} onClick={() => void copy()}><Copy className="mr-1 h-3.5 w-3.5" />Invite Friends</Button>
          </div>
          <div>
            <h4 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-foreground"><Users className="h-4 w-4" />Referrals ({query.data.stats.activeReferrals} active)</h4>
            <p className="mb-2 text-xs text-muted-foreground">Referrals activate automatically after 24 hours. After 15 days without opening the app, they become inactive until they return.</p>
            {query.data.referrals.length === 0 ? <p className="text-xs text-muted-foreground">No referrals yet. Invite friends using your referral link or code.</p> : (
              <div className="divide-y divide-border rounded-xl border border-border">
                {query.data.referrals.map((r) => (
                  <div key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-3 text-xs">
                    <div className="min-w-0"><p className="truncate font-semibold text-foreground">{r.name}</p><p className="text-muted-foreground">Joined {new Date(r.joinedAt).toLocaleDateString()} · Last active {new Date(r.lastActiveAt).toLocaleDateString()}</p></div>
                    <ReferralStatus status={r.status} activationAt={r.activationAt} fetchedAt={query.data.fetchedAt} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export function CashWithdrawForm({ onDone }: { onDone: () => void }) {
  const query = useEarningOverview();
  const client = useQueryClient();
  const fn = useServerFn(requestCashWithdrawal);
  const [method, setMethod] = useState<"JazzCash" | "Easypaisa" | "Bank Transfer">("JazzCash");
  const [amount, setAmount] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountTitle, setAccountTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const d = query.data;
  const globallyOff = d ? !d.earningEnabled : false;
  const disabled = !d || !d.withdrawEnabled;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const value = Number(amount);
    if (!Number.isFinite(value) || value < MIN_WITHDRAW_USD) { toast.error(`Minimum withdrawal is $${MIN_WITHDRAW_USD} (Rs. ${usdToPkr(MIN_WITHDRAW_USD)})`); return; }
    setBusy(true);
    try {
      await fn({ data: { usdAmount: value, method, accountNumber, accountTitle } });
      setAmount(""); setAccountNumber(""); setAccountTitle("");
      await client.invalidateQueries({ queryKey: ["earning-overview"] });
      onDone();
      toast.success("Withdraw request sent to Admin for approval");
    } catch (err) { toast.error(err instanceof Error ? err.message : "Withdraw request failed"); }
    finally { setBusy(false); }
  };
  return (
    <form onSubmit={(e) => void submit(e)} className="mt-5 space-y-3 rounded-2xl border border-border bg-card p-4">
      <h2 className="text-base font-bold text-foreground">Withdraw Cash Earnings</h2>
      <p className="text-xs text-muted-foreground">Minimum ${MIN_WITHDRAW_USD} (Rs. {usdToPkr(MIN_WITHDRAW_USD)}) · Available: {usd(d?.availableCashUsd ?? 0)}</p>
      <div className="grid grid-cols-3 gap-2">
        {(["JazzCash", "Easypaisa", "Bank Transfer"] as const).map((m) => (
          <button key={m} type="button" onClick={() => setMethod(m)} className={`rounded-lg py-2 text-xs font-bold ${method === m ? "bg-sidoo-gradient text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>{m === "Bank Transfer" ? "Bank" : m}</button>
        ))}
      </div>
      <Input type="number" min={MIN_WITHDRAW_USD} step="0.01" placeholder="Amount in $ (min 2)" value={amount} onChange={(e) => setAmount(e.target.value)} required disabled={disabled} />
      {Number(amount) > 0 && <p className="text-xs font-semibold text-sidoo-green">≈ Rs. {usdToPkr(Number(amount)).toLocaleString()}</p>}
      <Input placeholder="Account Number" value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} required disabled={disabled} />
      <Input placeholder="Account Title" value={accountTitle} onChange={(e) => setAccountTitle(e.target.value)} required disabled={disabled} />
      <Button type="submit" disabled={disabled || busy} className="bg-sidoo-gradient w-full font-bold text-primary-foreground disabled:opacity-50">
        <Send className="mr-2 h-4 w-4" />{busy ? "Submitting..." : "Request Withdraw"}
      </Button>
      {globallyOff ? <p className="text-center text-xs font-semibold text-sidoo-gold">Withdraw will open when Admin turns ON Earning</p>
        : d && !d.userEarningEnabled ? <p className="text-center text-xs font-semibold text-sidoo-gold">Earning is paused for your account</p>
        : d && !d.unlocked ? <p className="text-center text-xs text-muted-foreground">Complete all 4 targets in Creator Earning Center to unlock withdrawals</p> : null}
    </form>
  );
}
