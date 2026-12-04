import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Award,
  BadgeCheck,
  Bell,
  CheckCircle2,
  Film,
  Settings,
  Shield,
  Trophy,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";
import { coinsToPkr, estimateCreatorEarnings, evaluateCreatorUnlock } from "@/lib/earning-rules";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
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
  const { user, profile, isAdmin, appSettings, setAuthModalOpen, refreshProfile } = useApp();
  const [myVideos, setMyVideos] = useState<Array<{ id: string; title: string; views_count: number; likes_count: number }>>([]);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    if (!user) return;
    void supabase
      .from("videos")
      .select("id, title, views_count, likes_count")
      .eq("user_id", user.id)
      .eq("is_removed", false)
      .order("created_at", { ascending: false })
      .then(({ data }) => setMyVideos(data ?? []));
  }, [user]);

  const totalViews = myVideos.reduce((acc, v) => acc + v.views_count, profile?.total_views ?? 0);
  const totalLikes = myVideos.reduce((acc, v) => acc + v.likes_count, profile?.total_likes ?? 0);
  const unlock = evaluateCreatorUnlock({
    followers: profile?.followers_count ?? 0,
    views: totalViews,
    likes: totalLikes,
    videos: myVideos.length,
    violations30Days: profile?.violations_last_30_days ?? 0,
  });
  const pkrPer1000 = Number(appSettings?.coins_per_1000_pkr ?? 100);
  const estCreator = estimateCreatorEarnings(totalViews, pkrPer1000);

  const handleApplyCreator = async () => {
    if (!user || !profile) return;
    setApplying(true);
    try {
      const { error } = await supabase.from("creator_applications").insert({
        user_id: user.id,
        status: "under_review",
        followers_snapshot: profile.followers_count,
        views_snapshot: totalViews,
        likes_snapshot: totalLikes,
        videos_snapshot: myVideos.length,
      });
      if (error) throw error;
      await supabase.from("profiles").update({ creator_status: "under_review" }).eq("id", user.id);
      await refreshProfile();
      toast.success("Application submitted! Status: Under Review - 24 to 48 Hours.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not submit application");
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="mx-auto min-h-screen max-w-lg bg-background px-4 pb-24 pt-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-extrabold text-foreground">Profile</h1>
        <div className="flex items-center gap-2">
          <Link to="/leaderboard" className="rounded-lg bg-secondary p-2 text-foreground" aria-label="Leaderboard">
            <Trophy className="h-4 w-4 text-sidoo-gold" />
          </Link>
          <Link to="/notifications" className="rounded-lg bg-secondary p-2 text-foreground" aria-label="Notifications">
            <Bell className="h-4 w-4" />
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
                  {coinsToPkr(profile.total_earned_coins, pkrPer1000)}
                </p>
                <p className="text-[10px] text-muted-foreground">Earned PKR</p>
              </div>
            </div>
          </div>

          {/* Creator Earning Center */}
          <div className="mt-5 rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="h-5 w-5 text-primary" />
                <h3 className="text-base font-bold text-foreground">Creator Earning Center</h3>
              </div>
              {profile.is_creator_unlocked && (
                <span className="inline-flex items-center gap-1 rounded-full bg-sidoo-green/20 px-2.5 py-0.5 text-[10px] font-bold text-sidoo-green">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Unlocked
                </span>
              )}
            </div>

            {profile.is_creator_unlocked ? (
              <div className="mt-3 space-y-3">
                <div className="rounded-xl bg-sidoo-green/15 p-3 text-xs font-semibold text-sidoo-green">
                  Creator Earning Unlocked • Verified Blue Badge Active • 60% AdMob Revenue Share
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-secondary p-3">
                    <p className="text-muted-foreground">Total Views</p>
                    <p className="mt-0.5 text-lg font-extrabold text-foreground">{totalViews.toLocaleString()}</p>
                  </div>
                  <div className="rounded-xl bg-secondary p-3">
                    <p className="text-muted-foreground">Estimated Balance</p>
                    <p className="mt-0.5 text-lg font-extrabold text-sidoo-green">{estCreator.pkr} PKR</p>
                  </div>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  1,000 Views = 100 Coins (10 PKR) • Per Follower = 5 Coins • Per 100 Likes = 50 Coins • Per Upload = 20 Coins
                </p>
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                {unlock.items.map((item) => (
                  <div key={item.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-foreground">{item.label}</span>
                      <span className="font-bold text-muted-foreground">
                        {item.key === "violations"
                          ? item.met
                            ? "Clean (100%)"
                            : `${item.current} violations`
                          : `${item.current}/${item.target} (${item.percent}%)`}
                      </span>
                    </div>
                    <Progress value={item.percent} className="h-2" />
                  </div>
                ))}

                {profile.creator_status === "under_review" ? (
                  <div className="rounded-xl bg-sidoo-gold/15 p-3 text-center text-xs font-bold text-sidoo-gold">
                    Under Review - 24 to 48 Hours
                  </div>
                ) : (
                  <Button
                    disabled={!unlock.allMet || applying}
                    onClick={() => void handleApplyCreator()}
                    className="bg-sidoo-gradient w-full font-bold text-primary-foreground disabled:opacity-50"
                  >
                    {applying ? "Submitting..." : "Apply for Creator Earning"}
                  </Button>
                )}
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
                    <Film className="h-5 w-5 text-primary" />
                    <p className="mt-2 line-clamp-1 text-xs font-bold text-foreground">{v.title}</p>
                    <p className="text-[10px] text-muted-foreground">{v.views_count} views</p>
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