import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Film } from "lucide-react";
import { useApp } from "@/lib/app-context";
import { getOwnPost } from "@/lib/boost.functions";
import { BoostBadge, BoostButton, useMyBoosts } from "@/components/BoostControls";
import { EarningStatusBanner } from "@/components/EarningStatusBanner";
import { BottomNav } from "@/components/BottomNav";
import { Button } from "@/components/ui/button";
import { AuthModal } from "@/components/AuthModal";

export const Route = createFileRoute("/post/$videoId")({
  head: () => ({ meta: [
    { title: "Post Earnings — Sidoo" }, { name: "description", content: "See your own post's cash earnings and boost its visibility with in-app coins." },
    { property: "og:title", content: "Post Earnings — Sidoo" }, { property: "og:description", content: "Manage your own post earnings and boosts." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }), component: PostEarningsPage,
});
function PostEarningsPage() {
  const { videoId } = Route.useParams(); const { user, setAuthModalOpen } = useApp();
  const fn = useServerFn(getOwnPost);
  const query = useQuery({ queryKey: ["own-post", user?.id, videoId], queryFn: () => fn({ data: { videoId } }), enabled: Boolean(user), refetchInterval: 15000 });
  const boosts = useMyBoosts();
  return <div className="mx-auto min-h-screen max-w-lg bg-background px-4 pb-24 pt-5"><Link to="/profile" className="flex items-center gap-2 text-sm font-bold"><ArrowLeft className="h-4 w-4" />Profile</Link><h1 className="mt-5 text-xl font-extrabold">Post Earnings</h1><EarningStatusBanner className="mt-4" />{!user ? <Button className="mt-5" onClick={() => setAuthModalOpen(true)}>Sign in to view your post earnings</Button> : query.isPending ? <p className="mt-5 text-sm">Loading post…</p> : query.isError ? <div className="mt-5 rounded-xl border border-border bg-card p-5"><p className="text-sm">This post is unavailable or does not belong to you.</p><Button variant="outline" className="mt-3" onClick={() => void query.refetch()}>Try again</Button></div> : <section className="mt-5 space-y-4 rounded-2xl border border-border bg-card p-5"><Film className="h-8 w-8 text-primary" /><h2 className="text-lg font-bold">{query.data.title}</h2><p className="text-xs text-muted-foreground">{query.data.views_count} video views · {query.data.likes_count} likes</p><p className="text-xl font-extrabold text-sidoo-green">This Post Earned ${query.data.earnedUsd.toFixed(2)}</p><p className="text-xs text-muted-foreground">Only verified eligible ad views on this post create cash earnings after unlock. A boost improves placement, not guaranteed views or income.</p><BoostBadge kind="post" expiresAt={boosts.data?.find(b => b.video_id === videoId)?.expires_at ?? null} /><BoostButton kind="post" videoId={videoId} label="Boost This Post" /></section>}<BottomNav /><AuthModal /></div>;
}
