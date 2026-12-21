import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, BadgeCheck, Film } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";
import { setFollow } from "@/lib/social-client";
import { profileList } from "@/lib/social-rules";
import { Button } from "@/components/ui/button";
import { BottomNav } from "@/components/BottomNav";
import { AuthModal } from "@/components/AuthModal";
import { UserAvatar } from "@/components/UserAvatar";
import { ProfileListScreen } from "@/components/ProfileLists";
import { ReportBlockButtons } from "@/components/SafetyActions";

export const Route = createFileRoute("/user/$userId")({
  validateSearch: (search: Record<string, unknown>): { list?: string } => (typeof search["list"] === "string" ? { list: search["list"] } : {}),
  head: () => ({
    meta: [
      { title: "Profile — Sidoo" },
      { name: "description", content: "A Sidoo profile with its videos, followers and following." },
      { property: "og:title", content: "Profile — Sidoo" },
      { property: "og:description", content: "A Sidoo profile with its videos, followers and following." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: UserProfilePage,
});

function UserProfilePage() {
  const { userId } = Route.useParams();
  const { list } = Route.useSearch();
  const { user, setAuthModalOpen, refreshProfile } = useApp();
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const me = user?.id ?? null;

  const person = useQuery({
    queryKey: ["user-profile", userId, me],
    queryFn: async () => {
      const [{ data: profile, error }, { data: videos }, { data: follow }] = await Promise.all([
        supabase.from("profiles_public").select("id, username, display_name, avatar_url, bio, followers_count, following_count, total_likes, is_verified").eq("id", userId).maybeSingle(),
        supabase.from("discovery_videos").select("id, title, views_count").eq("user_id", userId).order("created_at", { ascending: false }).limit(100),
        me ? supabase.from("follows").select("id").eq("follower_id", me).eq("following_id", userId).maybeSingle() : Promise.resolve({ data: null }),
      ]);
      if (error) throw new Error(error.message);
      return profile ? { profile, videos: videos ?? [], followed: Boolean(follow) } : null;
    },
  });

  if (me === userId) return <Navigate to="/profile" replace />;

  const toggleFollow = async (follow: boolean) => {
    if (!me) { setAuthModalOpen(true); return; }
    setBusy(true);
    try {
      await setFollow(me, userId, follow);
      await Promise.all([refreshProfile(), client.invalidateQueries({ queryKey: ["user-profile"] })]);
    } catch {
      toast.error("Could not update follow");
    } finally { setBusy(false); }
  };

  const data = person.data;
  const open = profileList(list, false);
  const name = data?.profile.display_name || data?.profile.username || "Sidoo user";

  return (
    <div className="mx-auto min-h-screen max-w-lg bg-background px-4 pb-24 pt-5">
      {data && open ? (
        <ProfileListScreen
          ownerId={userId} kind={open}
          count={(open === "followers" ? data.profile.followers_count : data.profile.following_count) ?? 0}
          back={<Link to="/user/$userId" params={{ userId }} aria-label="Back to profile" className="rounded-lg bg-secondary p-2 text-foreground"><ArrowLeft className="h-4 w-4" /></Link>}
        />
      ) : (
        <>
          <div className="flex items-center gap-3">
            <Link to="/profile" aria-label="Back to my profile" className="rounded-lg bg-secondary p-2 text-foreground"><ArrowLeft className="h-4 w-4" /></Link>
            <h1 className="min-w-0 flex-1 truncate text-xl font-extrabold text-foreground">Profile</h1>
            {data && <div className="flex items-center gap-1"><ReportBlockButtons userId={userId} username={data.profile.username ?? ""} /></div>}
          </div>
          {person.isPending ? <p className="mt-8 text-center text-sm text-muted-foreground">Loading profile…</p>
            : person.isError ? <div className="mt-8 text-center"><p role="alert" className="text-sm text-destructive">This profile could not be loaded.</p><Button variant="outline" size="sm" className="mt-3" onClick={() => void person.refetch()}>Try again</Button></div>
            : !data ? <p className="mt-8 rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">This profile is not available.</p>
            : (
              <>
                <div className="mt-5 flex flex-col items-center text-center">
                  <UserAvatar size="xl" name={name} url={data.profile.avatar_url} />
                  <div className="mt-3 flex items-center gap-1.5">
                    <h2 className="text-lg font-bold text-foreground">{name}</h2>
                    {data.profile.is_verified && <BadgeCheck className="h-5 w-5 text-sidoo-cyan" />}
                  </div>
                  <p className="text-xs text-muted-foreground">@{data.profile.username}</p>
                  {data.profile.bio && <p className="mt-1.5 max-w-xs text-xs text-muted-foreground">{data.profile.bio}</p>}
                  <Button className={data.followed ? "mt-3" : "bg-sidoo-gradient mt-3 text-primary-foreground"} variant={data.followed ? "secondary" : "default"} size="sm" disabled={busy} onClick={() => void toggleFollow(!data.followed)}>
                    {data.followed ? "Following" : "Follow"}
                  </Button>
                  <div className="mt-4 grid w-full grid-cols-4 gap-2 rounded-2xl border border-border bg-card p-3">
                    <div>
                      <p className="text-base font-extrabold text-foreground">{data.videos.length}</p>
                      <p className="text-[10px] text-muted-foreground">Videos</p>
                    </div>
                    <Link to="/user/$userId" params={{ userId }} search={{ list: "followers" }} className="rounded-lg">
                      <p className="text-base font-extrabold text-foreground">{data.profile.followers_count ?? 0}</p>
                      <p className="text-[10px] text-muted-foreground">Followers</p>
                    </Link>
                    <Link to="/user/$userId" params={{ userId }} search={{ list: "following" }} className="rounded-lg">
                      <p className="text-base font-extrabold text-foreground">{data.profile.following_count ?? 0}</p>
                      <p className="text-[10px] text-muted-foreground">Following</p>
                    </Link>
                    <div>
                      <p className="text-base font-extrabold text-foreground">{data.profile.total_likes ?? 0}</p>
                      <p className="text-[10px] text-muted-foreground">Likes</p>
                    </div>
                  </div>
                </div>
                <div className="mt-5 space-y-2.5">
                  <h3 className="text-base font-bold text-foreground">Videos ({data.videos.length})</h3>
                  {data.videos.length === 0 ? <p className="rounded-xl border border-border bg-card p-5 text-center text-xs text-muted-foreground">No videos uploaded yet.</p> : (
                    <div className="grid grid-cols-3 gap-2">
                      {data.videos.map((v) => (
                        <div key={v.id} className="rounded-xl border border-border bg-card p-2.5">
                          <Film className="h-5 w-5 text-primary" />
                          <p className="mt-2 line-clamp-1 text-xs font-bold text-foreground">{v.title}</p>
                          <p className="text-[10px] text-muted-foreground">{v.views_count ?? 0} views</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
        </>
      )}
      <BottomNav />
      <AuthModal />
    </div>
  );
}
