import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  BadgeCheck,
  Bell,
  Film,
  Settings,
  Shield,
  Trophy,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";
import { EarningCenter, useEarningOverview } from "@/components/EarningCenter";
import { BoostBadge, BoostButton, PostBoostMenu, useMyBoosts, usePostEarnings } from "@/components/BoostControls";
import { StreakRewards } from "@/components/StreakRewards";
import { Button } from "@/components/ui/button";
import { AdMobBanner } from "@/components/AdMobComponents";
import { BottomNav } from "@/components/BottomNav";
import { AuthModal } from "@/components/AuthModal";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "Profile & Creator Center — Sidoo" },
      { name: "description", content: "Track your Creator Earning unlock progress, verified badge, and uploaded videos on Sidoo." },
      { property: "og:title", content: "Profile & Creator Center — Sidoo" },
      { property: "og:description", content: "Track your Creator Earning unlock progress, verified badge, and uploaded videos on Sidoo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { user, profile, isAdmin, setAuthModalOpen } = useApp();
  const [myVideos, setMyVideos] = useState<Array<{ id: string; title: string; views_count: number; likes_count: number }>>([]);
  const earning = useEarningOverview();
  const boosts = useMyBoosts();
  const postEarnings = usePostEarnings();
  const [savedVideos, setSavedVideos] = useState<Array<{ id: string; title: string; views_count: number; likes_count: number }>>([]);
  const [unread, setUnread] = useState(0);
  const [refCount, setRefCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    void supabase.from("video_saves").select("video_id").eq("user_id", user.id).order("created_at", { ascending: false }).limit(60)
      .then(async ({ data }) => {
        const ids = (data ?? []).map((r) => r.video_id);
        if (ids.length === 0) { setSavedVideos([]); return; }
        const { data: vids } = await supabase.from("videos").select("id, title, views_count, likes_count").in("id", ids).eq("is_removed", false);
        setSavedVideos(ids.map((id) => (vids ?? []).find((v) => v.id === id)).filter((v): v is NonNullable<typeof v> => Boolean(v)));
      });
    void supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("is_read", false)
      .then(({ count }) => setUnread(count ?? 0));
    void supabase.from("referrals").select("id", { count: "exact", head: true }).eq("inviter_id", user.id)
      .then(({ count }) => setRefCount(count ?? 0));
  }, [user]);

  useEffect(() => {
    if (!user) return;
    void supabase
      .from("videos")
      .select("id, title, views_count, likes_count")
      .eq("user_id", user.id)
      .eq("is_removed", false)
      .order("created_at", { ascending: false })
      .limit(100)
      .then(({ data }) => setMyVideos(data ?? []));
  }, [user]);

  return (
    <div className="mx-auto min-h-screen max-w-lg bg-background px-4 pb-24 pt-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-extrabold text-foreground">Profile</h1>
        <div className="flex items-center gap-2">
          <Link to="/leaderboard" className="rounded-lg bg-secondary p-2 text-foreground" aria-label="Leaderboard">
            <Trophy className="h-4 w-4 text-sidoo-gold" />
          </Link>
          <Link to="/notifications" className="relative rounded-lg bg-secondary p-2 text-foreground" aria-label="Notifications">
            <Bell className="h-4 w-4" />
            {unread > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground">{unread > 9 ? "9+" : unread}</span>}
          </Link>
          <Link to="/settings" className="rounded-lg bg-secondary p-2 text-foreground" aria-label="Settings">
            <Settings className="h-4 w-4" />
          </Link>
          {isAdmin && (
            <Link to="/admin" className="bg-sidoo-gradient rounded-lg p-2 text-primary-foreground" aria-label="Admin Panel">
              <Shield className="h-4 w-4" />
            </Link>
          )}
        </div>
      </div>

      {!user || !profile ? (
        <div className="mt-8 rounded-2xl border border-border bg-card p-6 text-center">
          <p className="text-sm font-semibold text-foreground">Sign in to view your Profile, Coins & Creator Center</p>
          <Button onClick={() => setAuthModalOpen(true)} className="bg-sidoo-gradient mt-4 text-primary-foreground">
            Sign In / Create Account
          </Button>
        </div>
      ) : (
        <>
          {/* User Header */}
          <div className="mt-5 flex flex-col items-center text-center">
            <div className="bg-sidoo-gradient flex h-20 w-20 items-center justify-center rounded-full text-2xl font-extrabold text-primary-foreground">
              {(profile.display_name || profile.username).slice(0, 1).toUpperCase()}
            </div>
            <div className="mt-3 flex items-center gap-1.5">
              <h2 className="text-lg font-bold text-foreground">{profile.display_name || profile.username}</h2>
              {profile.is_verified && <BadgeCheck className="h-5 w-5 text-sidoo-cyan" />}
            </div>
            <p className="text-xs text-muted-foreground">@{profile.username}</p>
            {profile.bio && <p className="mt-1.5 max-w-xs text-xs text-muted-foreground">{profile.bio}</p>}

            <div className="mt-4 grid w-full grid-cols-4 gap-2 rounded-2xl border border-border bg-card p-3">
              <div>
                <p className="text-base font-extrabold text-foreground">{profile.followers_count}</p>
                <p className="text-[10px] text-muted-foreground">Followers</p>
              </div>
              <div>
                <p className="text-base font-extrabold text-foreground">{profile.following_count}</p>
                <p className="text-[10px] text-muted-foreground">Following</p>
              </div>
              <div>
                <p className="text-base font-extrabold text-sidoo-gold">{profile.coins_balance}</p>
                <p className="text-[10px] text-muted-foreground">Coins</p>
              </div>
              <div>
                <p className="text-base font-extrabold text-sidoo-green">
                  ${(earning.data?.displayCashUsd ?? 0).toFixed(2)}
                </p>
                <p className="text-[10px] text-muted-foreground">Cash Balance</p>
              </div>
            </div>
          </div>

          <BoostBadge expiresAt={boosts.data?.find(b => b.kind === "profile")?.expires_at ?? null} kind="profile" />
          <BoostButton kind="profile" />
          <StreakRewards />
          <EarningCenter />

          <p className="mt-4 text-center text-xs text-muted-foreground">Total Likes {profile.total_likes} · Total Views {profile.total_views} · Referrals {refCount}</p>

          {/* Saved Videos */}
          <div className="mt-5 space-y-2.5">
            <h3 className="text-base font-bold text-foreground">Saved Videos ({savedVideos.length})</h3>
            {savedVideos.length === 0 ? (
              <p className="rounded-xl border border-border bg-card p-5 text-center text-xs text-muted-foreground">No saved videos yet.</p>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {savedVideos.map((v) => (
                  <div key={v.id} className="rounded-xl border border-border bg-card p-2.5">
                    <Film className="h-5 w-5 text-primary" />
                    <p className="mt-2 line-clamp-1 text-xs font-bold text-foreground">{v.title}</p>
                    <p className="text-[10px] text-muted-foreground">{v.likes_count} likes · {v.views_count} views</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* My Videos */}
          <div className="mt-5 space-y-2.5">
            <h3 className="text-base font-bold text-foreground">My Videos ({myVideos.length})</h3>
            {myVideos.length === 0 ? (
              <p className="rounded-xl border border-border bg-card p-5 text-center text-xs text-muted-foreground">
                No videos uploaded yet.
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {myVideos.map((v) => (
                  <div key={v.id} className="rounded-xl border border-border bg-card p-2.5">
                    <div className="flex items-center justify-between"><Film className="h-5 w-5 text-primary" /><PostBoostMenu videoId={v.id} /></div>
                    <p className="mt-2 line-clamp-1 text-xs font-bold text-foreground">{v.title}</p>
                    <p className="text-[10px] text-muted-foreground">{v.views_count} views</p>
                    <BoostBadge kind="post" expiresAt={boosts.data?.find(b => b.video_id === v.id)?.expires_at ?? null} />
                    <p className="mt-2 text-xs text-sidoo-green">This Post Earned ${(postEarnings.data?.find(p => p.videoId === v.id)?.earnedUsd ?? 0).toFixed(2)}</p>
                    <Link to="/post/$videoId" params={{ videoId: v.id }} className="mt-2 block text-xs font-bold text-primary">Post Earnings</Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      <div className="mt-6">
        <AdMobBanner placement="Profile" />
      </div>
      <BottomNav />
      <AuthModal />
    </div>
  );
}