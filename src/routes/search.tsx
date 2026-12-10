import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BadgeCheck, Flame, Hash, Play, Search as SearchIcon, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { AdMobBanner } from "@/components/AdMobComponents";
import { BottomNav } from "@/components/BottomNav";
import { BoostBadge } from "@/components/BoostControls";
import { ReportBlockButtons, useBlockedIds } from "@/components/SafetyActions";
import { AuthModal } from "@/components/AuthModal";

export const Route = createFileRoute("/search")({
  head: () => ({
    meta: [
      { title: "Search — Sidoo" },
      { name: "description", content: "Discover trending short videos, creators, and hashtags on Sidoo." },
      { property: "og:title", content: "Search — Sidoo" },
      { property: "og:description", content: "Discover trending short videos, creators, and hashtags on Sidoo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SearchPage,
});

const TRENDING_TAGS = ["#sidoo", "#pakistan", "#cricket", "#streetfood", "#funny", "#travel", "#music", "#tech"];

function SearchPage() {
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"videos" | "users" | "hashtags">("videos");
  const blocked = useBlockedIds();
  const [videos, setVideos] = useState<Array<{ id: string; title: string; views_count: number; category: string; hashtags: string[] }>>([]);
  const [users, setUsers] = useState<Array<{ id: string; username: string; display_name: string; followers_count: number; is_verified: boolean; boost_expires_at: string | null }>>([]);

  useEffect(() => {
    const run = async () => {
      const q = query.trim();
      let vq = supabase
        .from("videos")
        .select("id, title, views_count, category, hashtags")
        .eq("is_removed", false)
        .order("views_count", { ascending: false })
        .limit(20);
      if (q) vq = vq.ilike("title", `%${q}%`);
      const { data: vData } = await vq;
      setVideos(vData ?? []);

      let uq = supabase
        .from("profiles_public")
        .select("id, username, display_name, followers_count, is_verified, boost_expires_at")
        .order("boost_expires_at", { ascending: false, nullsFirst: false })
        .order("followers_count", { ascending: false })
        .limit(20);
      const safe = q.replace(/[^\p{L}\p{N} _-]/gu, "").trim();
      if (safe) uq = uq.or(`username.ilike.%${safe}%,display_name.ilike.%${safe}%`);
      const { data: uData } = await uq;
      setUsers(
        (uData ?? []).map((u) => ({
          id: u.id ?? "",
          username: u.username ?? "",
          display_name: u.display_name ?? "",
          followers_count: u.followers_count ?? 0,
          is_verified: u.is_verified ?? false,
          boost_expires_at: u.boost_expires_at,
        })),
      );
    };
    void run();
  }, [query]);

  return (
    <div className="mx-auto min-h-screen max-w-lg bg-background px-4 pb-24 pt-4">
      <div className="relative">
        <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search videos, creators, #hashtags..."
          className="pl-9"
        />
      </div>

      <div className="mt-4 flex gap-2">
        {(["videos", "users", "hashtags"] as const).map((tKey) => (
          <button
            key={tKey}
            type="button"
            onClick={() => setTab(tKey)}
            className={`flex-1 rounded-lg py-2 text-xs font-bold capitalize transition-colors ${
              tab === tKey ? "bg-sidoo-gradient text-primary-foreground" : "bg-secondary text-muted-foreground"
            }`}
          >
            {tKey}
          </button>
        ))}
      </div>

      {tab === "hashtags" && (
        <div className="mt-4 flex flex-wrap gap-2">
          {TRENDING_TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => {
                setQuery(tag.replace("#", ""));
                setTab("videos");
              }}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-sidoo-cyan"
            >
              <Hash className="h-3.5 w-3.5" />
              {tag.replace("#", "")}
            </button>
          ))}
        </div>
      )}

      {tab === "videos" && (
        <div className="mt-4 space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
            <Flame className="h-4 w-4 text-primary" />
            <span>Trending Videos</span>
          </div>
          {videos.length === 0 ? (
            <p className="rounded-xl border border-border bg-card p-6 text-center text-xs text-muted-foreground">
              No matching videos yet. Upload the first one!
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {videos.map((v) => (
                <Link
                  key={v.id}
                  to="/"
                  className="flex flex-col justify-between rounded-xl border border-border bg-card p-3 transition-colors hover:border-primary/60"
                >
                  <div className="flex h-28 items-center justify-center rounded-lg bg-secondary/70">
                    <Play className="h-8 w-8 text-primary" />
                  </div>
                  <div className="mt-2">
                    <p className="line-clamp-1 text-xs font-bold text-foreground">{v.title}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {v.views_count} views • {v.category}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "users" && (
        <div className="mt-4 space-y-2">
          {!query.trim() && <h2 className="text-xs font-bold text-muted-foreground">Suggested Users</h2>}
          {users.length === 0 ? (
            <p className="rounded-xl border border-border bg-card p-6 text-center text-xs text-muted-foreground">
              No creators found.
            </p>
          ) : (
            users.filter((u) => !blocked.has(u.id)).map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between rounded-xl border border-border bg-card p-3"
              >
                <div className="flex items-center gap-3">
                  <div className="bg-sidoo-gradient flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold text-primary-foreground">
                    {(u.display_name || u.username).slice(0, 1).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-1">
                      <span className="text-sm font-bold text-foreground">{u.display_name || u.username}</span>
                      <BoostBadge kind="profile" expiresAt={u.boost_expires_at} />
                      {u.is_verified && <BadgeCheck className="h-4 w-4 text-sidoo-cyan" />}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      @{u.username} • {u.followers_count} followers
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1"><ReportBlockButtons userId={u.id} username={u.username} /></div>
              </div>
            ))
          )}
        </div>
      )}

      <div className="mt-6">
        <AdMobBanner placement="Search" />
      </div>
      <BottomNav />
      <AuthModal />
    </div>
  );
}