import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Coins, Film } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";
import { Button } from "@/components/ui/button";
import { StreakRewards } from "@/components/StreakRewards";
import { BoostBadge, useMyBoosts } from "@/components/BoostBadge";
import { BoostButton } from "@/components/BoostControls";

const DESCRIPTION = "Claim your daily streak and use Coins to boost your Sidoo profile and posts.";

export const Route = createFileRoute("/coins")({
  head: () => ({ meta: [
    { title: "Coins — Sidoo" },
    { name: "description", content: DESCRIPTION },
    { property: "og:title", content: "Coins — Sidoo" },
    { property: "og:description", content: DESCRIPTION },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: CoinsPage,
});

function CoinsPage() {
  const { user, profile, setAuthModalOpen } = useApp();
  return <div className="mx-auto w-full max-w-3xl px-4 pb-16 pt-6">
    <h1 className="text-2xl font-extrabold text-foreground">Sidoo Coins</h1>

    <section aria-label="Coins" className="bg-wallet-coins mt-4 rounded-2xl p-4 text-wallet-coins-foreground shadow-lg">
      <div className="flex items-center gap-2"><Coins className="h-5 w-5" /><p className="text-xs font-bold uppercase tracking-wide">Coins</p></div>
      <p className="mt-4 text-3xl font-extrabold">{(profile?.coins_balance ?? 0).toLocaleString()}</p>
      <p className="mt-1 text-[11px] font-semibold opacity-90">Balance · {(profile?.total_earned_coins ?? 0).toLocaleString()} collected in total</p>
    </section>
    <p className="mt-2 text-[11px] font-bold text-muted-foreground">Coins are only for boosts. They have no real-world value and are never cash.</p>

    {user ? <><StreakRewards /><Boosts userId={user.id} /></> : <div className="mt-4 rounded-2xl border border-border bg-card p-4 text-center"><p className="text-sm">Sign in to claim and use your coins</p><Button className="bg-sidoo-gradient mt-3 text-primary-foreground" onClick={() => setAuthModalOpen(true)}>Sign In / Create Account</Button></div>}
  </div>;
}

/** Spend Coins: one profile boost, and one post boost on any of the creator's own videos. */
function Boosts({ userId }: { userId: string }) {
  const boosts = useMyBoosts();
  const videos = useQuery({
    queryKey: ["own-videos", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("videos").select("id, title, views_count").eq("user_id", userId).eq("is_removed", false).order("created_at", { ascending: false }).limit(100);
      if (error) throw new Error("Could not load your videos");
      return data ?? [];
    },
  });
  const expiry = (match: (b: { kind: string; video_id: string | null }) => boolean) => boosts.data?.find(match)?.expires_at ?? null;
  return <section className="mt-5 space-y-3 rounded-2xl border border-border bg-card p-4">
    <h2 className="text-base font-bold text-foreground">Boosts</h2>
    <p className="text-xs text-muted-foreground">A profile boost shows you higher in Search and Suggested Users in the Sidoo app. A post boost gives one video priority in the For You feed.</p>
    <BoostBadge kind="profile" expiresAt={expiry((b) => b.kind === "profile")} />
    <BoostButton kind="profile" />
    <h3 className="pt-2 text-sm font-bold text-foreground">Boost a post</h3>
    {videos.isPending ? <p className="text-xs text-muted-foreground">Loading your videos…</p>
      : videos.isError ? <Button variant="outline" onClick={() => void videos.refetch()}>Retry loading videos</Button>
      : videos.data.length === 0 ? <p className="rounded-xl border border-border p-4 text-center text-xs text-muted-foreground">No videos yet. Post videos from the Sidoo app.</p>
      : <div className="divide-y divide-border rounded-xl border border-border">{videos.data.map((v) => (
        <div key={v.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3">
          <div className="flex min-w-0 items-center gap-3"><Film className="h-5 w-5 shrink-0 text-primary" /><div className="min-w-0"><p className="truncate text-sm font-bold text-foreground">{v.title}</p><p className="text-[11px] text-muted-foreground">{v.views_count.toLocaleString()} video views</p><BoostBadge kind="post" expiresAt={expiry((b) => b.kind === "post" && b.video_id === v.id)} /></div></div>
          <div className="shrink-0"><BoostButton kind="post" videoId={v.id} label="Boost Post" /></div>
        </div>
      ))}</div>}
  </section>;
}
