import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, BadgeCheck, Coins, Trophy } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { BottomNav } from "@/components/BottomNav";
import { appTitle } from "@/lib/brand";

export const Route = createFileRoute("/leaderboard")({
  head: () => ({
    meta: [
      { title: appTitle("Leaderboard") },
      { name: "description", content: "Top Creators of the Week and Top Coin Earners on Sidoo." },
      { property: "og:title", content: appTitle("Leaderboard") },
      { property: "og:description", content: "Top Creators of the Week and Top Coin Earners on Sidoo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LeaderboardPage,
});

function LeaderboardPage() {
  const [tab, setTab] = useState<"earners" | "creators">("earners");
  const [rows, setRows] = useState<
    Array<{ id: string; username: string; display_name: string; total_earned_coins: number; followers_count: number; is_verified: boolean }>
  >([]);

  useEffect(() => {
    const orderCol = tab === "earners" ? "total_earned_coins" : "followers_count";
    void supabase
      .from("profiles_public")
      .select("id, username, display_name, total_earned_coins, followers_count, is_verified")
      .order(orderCol, { ascending: false })
      .limit(20)
      .then(({ data }) =>
        setRows(
          (data ?? []).map((r) => ({
            id: r.id ?? "",
            username: r.username ?? "",
            display_name: r.display_name ?? "",
            total_earned_coins: r.total_earned_coins ?? 0,
            followers_count: r.followers_count ?? 0,
            is_verified: r.is_verified ?? false,
          })),
        ),
      );
  }, [tab]);

  return (
    <div className="mx-auto min-h-screen max-w-lg bg-background px-4 pb-24 pt-5">
      <div className="flex items-center gap-3">
        <Link to="/profile" className="rounded-lg bg-secondary p-2 text-foreground">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <h1 className="text-xl font-extrabold text-foreground">Leaderboard</h1>
      </div>

      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={() => setTab("earners")}
          className={`flex-1 rounded-lg py-2 text-xs font-bold ${
            tab === "earners" ? "bg-sidoo-gradient text-primary-foreground" : "bg-secondary text-muted-foreground"
          }`}
        >
          Top Earners
        </button>
        <button
          type="button"
          onClick={() => setTab("creators")}
          className={`flex-1 rounded-lg py-2 text-xs font-bold ${
            tab === "creators" ? "bg-sidoo-gradient text-primary-foreground" : "bg-secondary text-muted-foreground"
          }`}
        >
          Top Creators of Week
        </button>
      </div>

      <div className="mt-4 space-y-2">
        {rows.length === 0 ? (
          <p className="rounded-xl border border-border bg-card p-6 text-center text-xs text-muted-foreground">
            No leaderboard entries yet.
          </p>
        ) : (
          rows.map((r, i) => (
            <div key={r.id} className="flex items-center justify-between rounded-xl border border-border bg-card p-3">
              <div className="flex items-center gap-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-secondary text-xs font-extrabold text-sidoo-gold">
                  {i === 0 ? <Trophy className="h-4 w-4" /> : `#${i + 1}`}
                </span>
                <div>
                  <div className="flex items-center gap-1">
                    <span className="text-sm font-bold text-foreground">{r.display_name || r.username}</span>
                    {r.is_verified && <BadgeCheck className="h-4 w-4 text-sidoo-cyan" />}
                  </div>
                  <p className="text-xs text-muted-foreground">@{r.username}</p>
                </div>
              </div>
              <div className="flex items-center gap-1 text-xs font-bold text-sidoo-gold">
                <Coins className="h-3.5 w-3.5" />
                <span>{tab === "earners" ? `${r.total_earned_coins} Coins` : `${r.followers_count} Followers`}</span>
              </div>
            </div>
          ))
        )}
      </div>
      <BottomNav />
    </div>
  );
}