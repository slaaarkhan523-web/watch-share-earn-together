import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  BadgeCheck,
  Bell,
  Settings,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";
import { APP_NOTIFICATION_TYPES } from "@/lib/notification-list";
import { Button } from "@/components/ui/button";
import { AdMobBanner } from "@/components/AdMobComponents";
import { BottomNav } from "@/components/BottomNav";
import { AuthModal } from "@/components/AuthModal";
import { ProfileAvatarEditor } from "@/components/ProfileAvatarEditor";
import { ProfileListScreen } from "@/components/ProfileLists";
import { SocialBack } from "@/components/ProfileLink";
import { VideoGrid } from "@/components/VideoGrid";
import { profileList } from "@/lib/social-rules";

export const Route = createFileRoute("/profile")({
  validateSearch: (search: Record<string, unknown>): { list?: string } => (typeof search["list"] === "string" ? { list: search["list"] } : {}),
  head: () => ({
    meta: [
      { title: "Profile — Sidoo" },
      { name: "description", content: "Your Sidoo profile, followers, saved videos and uploaded videos." },
      { property: "og:title", content: "Profile — Sidoo" },
      { property: "og:description", content: "Your Sidoo profile, followers, saved videos and uploaded videos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { user, profile, setAuthModalOpen, refreshProfile } = useApp();
  const [myVideos, setMyVideos] = useState<Array<{ id: string; title: string; views_count: number; likes_count: number; video_url: string; storage_path: string | null; post_type: string }>>([]);
  const [savedVideos, setSavedVideos] = useState<Array<{ id: string; title: string; views_count: number; likes_count: number; video_url: string; storage_path: string | null; post_type: string }>>([]);
  const [revision, setRevision] = useState(0);
  useEffect(() => { const refresh = (event: Event) => { const id = (event as CustomEvent<string>).detail; setMyVideos(v => v.filter(p => p.id !== id)); setSavedVideos(v => v.filter(p => p.id !== id)); setRevision(n => n + 1); }; window.addEventListener("sidoo-video-deleted", refresh); return () => window.removeEventListener("sidoo-video-deleted", refresh); }, []);
  const [unread, setUnread] = useState(0);
  const { list } = Route.useSearch();
  const openList = user && profile ? profileList(list, true) : null;

  // The counts are read again whenever the profile or one of its lists is opened.
  useEffect(() => { if (user) void refreshProfile(); }, [user?.id, list]);

  useEffect(() => {
    if (!user) return;
    void supabase.from("video_saves").select("video_id").eq("user_id", user.id).order("created_at", { ascending: false }).limit(60)
      .then(async ({ data }) => {
        const ids = (data ?? []).map((r) => r.video_id);
        if (ids.length === 0) { setSavedVideos([]); return; }
        const { data: vids } = await supabase.from("videos").select("id, title, views_count, likes_count, video_url, storage_path, post_type").in("id", ids).eq("is_removed", false);
        setSavedVideos(ids.map((id) => (vids ?? []).find((v) => v.id === id)).filter((v): v is NonNullable<typeof v> => Boolean(v)));
      });
    void supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("is_read", false).in("type", APP_NOTIFICATION_TYPES)
      .then(({ count }) => setUnread(count ?? 0));
  }, [user, revision]);

  useEffect(() => {
    if (!user) return;
    void supabase
      .from("videos")
      .select("id, title, views_count, likes_count, video_url, storage_path, post_type")
      .eq("user_id", user.id)
      .eq("is_removed", false)
      .order("created_at", { ascending: false })
      .limit(100)
      .then(({ data }) => setMyVideos(data ?? []));
  }, [user, revision]);

  return (
    <div className="mx-auto min-h-screen max-w-lg bg-background px-4 pb-24 pt-5">
      {user && profile && openList ? (
        <ProfileListScreen
          ownerId={user.id} kind={openList}
          count={openList === "followers" ? profile.followers_count : openList === "following" ? profile.following_count : profile.total_likes}
          back={<Link to="/profile" aria-label="Back to profile" className="rounded-lg bg-secondary p-2 text-foreground"><ArrowLeft className="h-4 w-4" /></Link>}
        />
      ) : (<>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2"><SocialBack /><h1 className="text-xl font-extrabold text-foreground">Profile</h1></div>
        <div className="flex items-center gap-2">
          <Link to="/notifications" className="relative rounded-lg bg-secondary p-2 text-foreground" aria-label="Notifications">
            <Bell className="h-4 w-4" />
            {unread > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground">{unread > 9 ? "9+" : unread}</span>}
          </Link>
          <Link to="/settings" className="rounded-lg bg-secondary p-2 text-foreground" aria-label="Settings">
            <Settings className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {!user || !profile ? (
        <div className="mt-8 rounded-2xl border border-border bg-card p-6 text-center">
          <p className="text-sm font-semibold text-foreground">Sign in to view your Profile</p>
          <Button onClick={() => setAuthModalOpen(true)} className="bg-sidoo-gradient mt-4 text-primary-foreground">
            Sign In / Create Account
          </Button>
        </div>
      ) : (
        <>
          {/* User Header */}
          <div className="mt-5 flex flex-col items-center text-center">
            <ProfileAvatarEditor
              userId={user.id}
              name={profile.display_name || profile.username}
              url={profile.avatar_url}
              onUploaded={refreshProfile}
            />
            <div className="mt-3 flex items-center gap-1.5">
              <h2 className="text-lg font-bold text-foreground">{profile.display_name || profile.username}</h2>
              {profile.is_verified && <BadgeCheck className="h-5 w-5 text-sidoo-cyan" />}
            </div>
            <p className="text-xs text-muted-foreground">@{profile.username}</p>
            {profile.bio && <p className="mt-1.5 max-w-xs text-xs text-muted-foreground">{profile.bio}</p>}

            <Button asChild variant="secondary" className="mt-3"><Link to="/settings">Edit Profile</Link></Button>
            <div className="mt-4 grid w-full grid-cols-4 gap-2 rounded-2xl border border-border bg-card p-3">
              <div>
                <p className="text-base font-extrabold text-foreground">{myVideos.length}</p>
                <p className="text-[10px] text-muted-foreground">Videos</p>
              </div>
              <Link to="/profile" search={{ list: "followers" }} className="rounded-lg">
                <p className="text-base font-extrabold text-foreground">{profile.followers_count}</p>
                <p className="text-[10px] text-muted-foreground">Followers</p>
              </Link>
              <Link to="/profile" search={{ list: "following" }} className="rounded-lg">
                <p className="text-base font-extrabold text-foreground">{profile.following_count}</p>
                <p className="text-[10px] text-muted-foreground">Following</p>
              </Link>
              <Link to="/profile" search={{ list: "likes" }} className="rounded-lg">
                <p className="text-base font-extrabold text-foreground">{profile.total_likes}</p>
                <p className="text-[10px] text-muted-foreground">Likes</p>
              </Link>
            </div>
          </div>


          {/* Saved Videos */}
          <div className="mt-5 space-y-2.5">
            <h3 className="text-base font-bold text-foreground">Saved Videos ({savedVideos.length})</h3>
            {savedVideos.length === 0 ? (
              <p className="rounded-xl border border-border bg-card p-5 text-center text-xs text-muted-foreground">No saved videos yet.</p>
            ) : (
              <VideoGrid videos={savedVideos} />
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
              <VideoGrid videos={myVideos} ownerId={user.id} />
            )}
          </div>
        </>
      )}

      <div className="mt-6">
        <AdMobBanner placement="Profile" />
      </div>
      </>)}
      <BottomNav />
      <AuthModal />
    </div>
  );
}