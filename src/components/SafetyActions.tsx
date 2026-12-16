import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, Flag } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";

export function useBlockedIds() {
  const { user } = useApp();
  const query = useQuery({
    queryKey: ["blocked-users", user?.id], enabled: Boolean(user),
    queryFn: async () => { const { data } = await supabase.from("user_blocks").select("blocked_id").limit(1000); return new Set((data ?? []).map(r => r.blocked_id)); },
  });
  return query.data ?? new Set<string>();
}

export function ReportBlockButtons({ userId, username, compact }: { userId: string; username: string; compact?: boolean }) {
  const { user, setAuthModalOpen } = useApp();
  const client = useQueryClient();
  if (user?.id === userId) return null;
  async function report() {
    if (!user) { setAuthModalOpen(true); return; }
    const { error } = await supabase.from("profile_reports").insert({ reporter_id: user.id, reported_id: userId });
    if (error) toast.error("Could not send report"); else toast.info(`@${username} reported to the Sidoo Team for review.`);
  }
  async function block() {
    if (!user) { setAuthModalOpen(true); return; }
    if (!window.confirm(`Block @${username}? You will no longer see their videos.`)) return;
    const { error } = await supabase.from("user_blocks").insert({ blocker_id: user.id, blocked_id: userId });
    if (error && error.code !== "23505") { toast.error("Could not block user"); return; }
    await client.invalidateQueries({ queryKey: ["blocked-users"] });
    toast.success(`@${username} blocked`);
  }
  const cls = compact ? "flex flex-col items-center gap-1 text-muted-foreground hover:text-destructive" : "rounded-lg p-1.5 text-muted-foreground hover:text-destructive";
  return <>
    <button type="button" onClick={() => void report()} className={cls} aria-label={`Report @${username}`}><Flag className="h-4 w-4" /></button>
    <button type="button" onClick={() => void block()} className={cls} aria-label={`Block @${username}`}><Ban className="h-4 w-4" /></button>
  </>;
}
