import { createFileRoute } from "@tanstack/react-router";
import { Coins } from "lucide-react";
import { useApp } from "@/lib/app-context";
import { Button } from "@/components/ui/button";
import { AdMobBanner } from "@/components/AdMobComponents";
import { BottomNav } from "@/components/BottomNav";
import { AuthModal } from "@/components/AuthModal";
import { StreakRewards } from "@/components/StreakRewards";

export const Route = createFileRoute("/coins")({
  head: () => ({ meta: [
    { title: "Coins — Sidoo" },
    { name: "description", content: "Claim your daily streak, watch an ad for coins and use coins to boost your posts on Sidoo." },
    { property: "og:title", content: "Coins — Sidoo" },
    { property: "og:description", content: "Claim your daily streak, watch an ad for coins and use coins to boost your posts on Sidoo." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }), component: CoinsPage,
});

function CoinsPage() {
  const { user, profile, setAuthModalOpen } = useApp();
  return <div className="mx-auto min-h-screen max-w-lg bg-background px-4 pb-40 pt-5">
    <h1 className="text-2xl font-extrabold text-foreground">Sidoo Coins</h1>

    <section aria-label="Coins" className="bg-coins-card mt-4 rounded-2xl p-4 text-coins-card-foreground shadow-lg">
      <div className="flex items-center gap-2"><Coins className="h-5 w-5" /><p className="text-xs font-bold uppercase tracking-wide">Coins</p></div>
      <p className="mt-4 text-3xl font-extrabold">{(profile?.coins_balance ?? 0).toLocaleString()}</p>
      <p className="mt-1 text-[11px] font-semibold opacity-90">In-app balance · {(profile?.total_earned_coins ?? 0).toLocaleString()} collected in total</p>
    </section>
    <p className="mt-2 text-[11px] font-bold text-muted-foreground">Coins are only for boosts and use inside Sidoo. They have no real-world value.</p>

    {user ? <StreakRewards /> : <div className="mt-4 rounded-2xl border border-border bg-card p-4 text-center"><p className="text-sm">Sign in to claim and use your coins</p><Button className="bg-sidoo-gradient mt-3 text-primary-foreground" onClick={() => setAuthModalOpen(true)}>Sign In / Create Account</Button></div>}

    <div className="fixed inset-x-0 bottom-16 z-30 mx-auto max-w-lg px-2 pb-1"><AdMobBanner placement="Coins" /></div><BottomNav /><AuthModal />
  </div>;
}
