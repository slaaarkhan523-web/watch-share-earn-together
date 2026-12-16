import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Film } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";
import { getPostEarnings } from "@/lib/post-earning.functions";
import { Button } from "@/components/ui/button";

export function usePostEarnings() {
  const { user } = useApp(); const fn = useServerFn(getPostEarnings);
  return useQuery({ queryKey: ["post-earnings", user?.id], queryFn: () => fn(), enabled: Boolean(user), refetchInterval: 15000 });
}

/** The signed-in creator's own videos with what each one has earned. */
export function PostEarningsList() {
  const { user } = useApp(); const userId = user?.id;
  const earnings = usePostEarnings();
  const videos = useQuery({
    queryKey: ["own-videos", userId], enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await supabase.from("videos").select("id, title, views_count").eq("user_id", userId ?? "").eq("is_removed", false).order("created_at", { ascending: false }).limit(100);
      if (error) throw new Error("Could not load your videos");
      return data ?? [];
    },
  });
  return (
    <section className="mt-6 space-y-3">
      <h2 className="text-base font-bold text-foreground">Earnings by Video</h2>
      {videos.isPending ? <p className="text-xs text-muted-foreground">Loading your videos…</p>
        : videos.isError ? <Button variant="outline" onClick={() => void videos.refetch()}>Retry loading videos</Button>
        : videos.data.length === 0 ? <p className="rounded-xl border border-border bg-card p-4 text-center text-xs text-muted-foreground">No videos yet. Post videos from the Sidoo app.</p>
        : <div className="divide-y divide-border rounded-xl border border-border bg-card">{videos.data.map((v) => (
          <div key={v.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3">
            <div className="flex min-w-0 items-center gap-3"><Film className="h-5 w-5 shrink-0 text-primary" /><div className="min-w-0"><p className="truncate text-sm font-bold text-foreground">{v.title}</p><p className="text-[11px] text-muted-foreground">{v.views_count.toLocaleString()} video views</p></div></div>
            <div className="text-right"><p className="text-sm font-extrabold text-sidoo-green">${(earnings.data?.find((p) => p.videoId === v.id)?.earnedUsd ?? 0).toFixed(2)}</p><Link to="/post/$videoId" params={{ videoId: v.id }} className="text-xs font-bold text-primary">Details</Link></div>
          </div>
        ))}</div>}
    </section>
  );
}
