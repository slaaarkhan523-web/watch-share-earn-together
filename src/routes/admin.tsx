import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Check, Shield, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useApp } from "@/lib/app-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BottomNav } from "@/components/BottomNav";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin Panel — Sidoo" },
      { name: "description", content: "Manage Sidoo AdMob IDs, creator approvals, withdrawals, and moderation." },
      { property: "og:title", content: "Admin Panel — Sidoo" },
      { property: "og:description", content: "Manage Sidoo AdMob IDs, creator approvals, withdrawals, and moderation." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const { isAdmin, appSettings, refreshSettings } = useApp();
  const [withdraws, setWithdraws] = useState<Tables<"withdraw_requests">[]>([]);
  const [apps, setApps] = useState<Tables<"creator_applications">[]>([]);
  const [ratePkr, setRatePkr] = useState(String(appSettings?.coins_per_1000_pkr ?? 100));
  const [bannerId, setBannerId] = useState(appSettings?.admob_banner_id ?? "");
  const [interstitialId, setInterstitialId] = useState(appSettings?.admob_interstitial_id ?? "");
  const [rewardedId, setRewardedId] = useState(appSettings?.admob_rewarded_id ?? "");

  const loadAdminData = async () => {
    const [{ data: wData }, { data: aData }] = await Promise.all([
      supabase.from("withdraw_requests").select("*").order("created_at", { ascending: false }).limit(30),
      supabase.from("creator_applications").select("*").order("created_at", { ascending: false }).limit(30),
    ]);
    setWithdraws(wData ?? []);
    setApps(aData ?? []);
  };

  useEffect(() => {
    if (isAdmin) void loadAdminData();
  }, [isAdmin]);

  const updateWithdraw = async (w: Tables<"withdraw_requests">, status: "approved" | "sent" | "rejected") => {
    const patch: Record<string, unknown> = { status };
    if (status === "approved") patch["approved_at"] = new Date().toISOString();
    if (status === "sent") patch["sent_at"] = new Date().toISOString();
    if (status === "rejected") patch["rejection_reason"] = "Rejected by Admin — coins refunded";

    await supabase.from("withdraw_requests").update(patch).eq("id", w.id);
    if (status === "rejected") {
      const { data: prof } = await supabase.from("profiles").select("coins_balance").eq("id", w.user_id).maybeSingle();
      if (prof) {
        await supabase
          .from("profiles")
          .update({ coins_balance: prof.coins_balance + w.coins_amount })
          .eq("id", w.user_id);
      }
      await supabase.from("notifications").insert({
        user_id: w.user_id,
        type: "withdraw_rejected",
        title: "Withdrawal Rejected — Coins Refunded",
        body: `${w.coins_amount} Coins refunded to your wallet.`,
      });
    } else if (status === "sent") {
      await supabase.from("notifications").insert({
        user_id: w.user_id,
        type: "withdraw_sent",
        title: "Money Sent!",
        body: `Your money (${w.pkr_amount} PKR) has been sent to your ${w.method}.`,
      });
    }
    toast.success(`Withdraw marked ${status}`);
    await loadAdminData();
  };

  const reviewCreator = async (app: Tables<"creator_applications">, approved: boolean) => {
    await supabase
      .from("creator_applications")
      .update({ status: approved ? "approved" : "rejected", reviewed_at: new Date().toISOString() })
      .eq("id", app.id);
    await supabase
      .from("profiles")
      .update({
        creator_status: approved ? "approved" : "rejected",
        is_creator_unlocked: approved,
        is_verified: approved,
      })
      .eq("id", app.user_id);
    if (approved) {
      await supabase.from("notifications").insert({
        user_id: app.user_id,
        type: "creator_unlocked",
        title: "Creator Earning Unlocked!",
        body: "Congratulations! Your Verified Blue Badge and 60% AdMob revenue share are now active.",
      });
    }
    toast.success(approved ? "Creator approved!" : "Application rejected");
    await loadAdminData();
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await supabase
      .from("app_settings")
      .update({
        coins_per_1000_pkr: Number(ratePkr) || 100,
        admob_banner_id: bannerId,
        admob_interstitial_id: interstitialId,
        admob_rewarded_id: rewardedId,
      })
      .eq("id", 1);
    await refreshSettings();
    toast.success("Admin settings saved!");
  };

  return (
    <div className="mx-auto min-h-screen max-w-lg bg-background px-4 pb-24 pt-5">
      <div className="flex items-center gap-3">
        <Link to="/profile" className="rounded-lg bg-secondary p-2 text-foreground">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <h1 className="text-xl font-extrabold text-foreground">Sidoo Admin Panel</h1>
      </div>

      {!isAdmin ? (
        <div className="mt-6 rounded-2xl border border-border bg-card p-6 text-center">
          <Shield className="mx-auto h-8 w-8 text-primary" />
          <p className="mt-2 text-sm font-bold text-foreground">Admin Access Required</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Only accounts with the admin role can approve withdrawals, creators, and AdMob IDs.
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-5">
          {/* AdMob Stats */}
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl border border-border bg-card p-3">
              <p className="text-muted-foreground">Total AdMob Revenue</p>
              <p className="mt-1 text-lg font-extrabold text-sidoo-green">
                ${appSettings?.admob_total_revenue_usd ?? 0}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-3">
              <p className="text-muted-foreground">Daily Revenue / eCPM</p>
              <p className="mt-1 text-lg font-extrabold text-foreground">
                ${appSettings?.admob_daily_revenue_usd ?? 0} • ${appSettings?.admob_ecpm ?? 0}
              </p>
            </div>
          </div>

          {/* Withdraw Requests */}
          <div className="space-y-2">
            <h2 className="text-sm font-bold text-foreground">Withdraw Requests (Manual Approval Only)</h2>
            {withdraws.map((w) => (
              <div key={w.id} className="rounded-xl border border-border bg-card p-3 text-xs">
                <p className="font-bold text-foreground">
                  {w.account_title} • {w.coins_amount} Coins ({w.pkr_amount} PKR)
                </p>
                <p className="text-muted-foreground">
                  {w.method}: {w.account_number} • Status: {w.status}
                </p>
                <div className="mt-2 flex gap-2">
                  <Button size="sm" onClick={() => void updateWithdraw(w, "approved")}>
                    Approve (10m)
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => void updateWithdraw(w, "sent")}>
                    <Check className="mr-1 h-3 w-3" /> Money Sent
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => void updateWithdraw(w, "rejected")}>
                    <X className="mr-1 h-3 w-3" /> Reject
                  </Button>
                </div>
              </div>
            ))}
          </div>

          {/* Creator Applications */}
          <div className="space-y-2">
            <h2 className="text-sm font-bold text-foreground">Creator Applications</h2>
            {apps.map((a) => (
              <div key={a.id} className="flex items-center justify-between rounded-xl border border-border bg-card p-3 text-xs">
                <div>
                  <p className="font-bold text-foreground">Status: {a.status}</p>
                  <p className="text-muted-foreground">
                    {a.followers_snapshot} followers • {a.views_snapshot} views • {a.videos_snapshot} videos
                  </p>
                </div>
                <div className="flex gap-1.5">
                  <Button size="sm" onClick={() => void reviewCreator(a, true)}>
                    Approve
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => void reviewCreator(a, false)}>
                    Reject
                  </Button>
                </div>
              </div>
            ))}
          </div>

          {/* AdMob & Rate Settings */}
          <form onSubmit={saveSettings} className="space-y-2.5 rounded-2xl border border-border bg-card p-4 text-xs">
            <h2 className="text-sm font-bold text-foreground">AdMob IDs & Coin Rate (Auto-Withdraw: OFF)</h2>
            <Input value={ratePkr} onChange={(e) => setRatePkr(e.target.value)} placeholder="PKR per 1000 Coins" />
            <Input value={bannerId} onChange={(e) => setBannerId(e.target.value)} placeholder="AdMob Banner ID" />
            <Input value={interstitialId} onChange={(e) => setInterstitialId(e.target.value)} placeholder="AdMob Interstitial ID" />
            <Input value={rewardedId} onChange={(e) => setRewardedId(e.target.value)} placeholder="AdMob Rewarded ID" />
            <Button type="submit" className="bg-sidoo-gradient w-full text-primary-foreground">
              Save Admin Settings
            </Button>
          </form>
        </div>
      )}
      <BottomNav />
    </div>
  );
}