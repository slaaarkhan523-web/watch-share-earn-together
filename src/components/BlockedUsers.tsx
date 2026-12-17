import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ChatAvatar } from "@/components/chat/ChatAvatar";

type BlockedUser = { id: string; username: string; display_name: string; avatar_url: string | null };

/** The people this account has blocked, each with an Unblock button. */
export function BlockedUsers({ userId }: { userId: string }) {
  const client = useQueryClient();
  const list = useQuery({
    queryKey: ["blocked-list", userId],
    queryFn: async (): Promise<BlockedUser[]> => {
      const { data: blocks, error } = await supabase.from("user_blocks").select("blocked_id").eq("blocker_id", userId).order("created_at", { ascending: false }).limit(200);
      if (error) throw new Error("Blocked users could not be loaded");
      const ids = (blocks ?? []).map((b) => b.blocked_id);
      if (ids.length === 0) return [];
      const { data: people } = await supabase.from("profiles_public").select("id,username,display_name,avatar_url").in("id", ids);
      const byId = new Map((people ?? []).map((p) => [p.id, p]));
      return ids.map((id) => { const p = byId.get(id); return { id, username: p?.username ?? "", display_name: p?.display_name ?? "", avatar_url: p?.avatar_url ?? null }; });
    },
  });

  const unblock = async (person: BlockedUser) => {
    const { error } = await supabase.from("user_blocks").delete().eq("blocker_id", userId).eq("blocked_id", person.id);
    if (error) { toast.error("Could not unblock user"); return; }
    await Promise.all([client.invalidateQueries({ queryKey: ["blocked-list"] }), client.invalidateQueries({ queryKey: ["blocked-users"] })]);
    toast.success(`${person.display_name || person.username || "User"} unblocked`);
  };

  return (
    <section aria-labelledby="blocked-title" className="mt-4 rounded-2xl border border-border bg-card p-4">
      <h2 id="blocked-title" className="text-sm font-bold text-foreground">Blocked Users</h2>
      {list.isError ? <p className="mt-2 text-xs text-destructive">Blocked users could not be loaded.</p>
        : list.isPending ? <p className="mt-2 text-xs text-muted-foreground">Loading...</p>
        : list.data.length === 0 ? <p className="mt-2 text-xs text-muted-foreground">You have not blocked anyone.</p>
        : (
          <ul className="mt-3 space-y-2">
            {list.data.map((person) => {
              const name = person.display_name || person.username || "Sidoo user";
              return (
                <li key={person.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
                  <ChatAvatar name={name} url={person.avatar_url} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-foreground">{name}</span>
                    {person.username && <span className="block truncate text-xs text-muted-foreground">@{person.username}</span>}
                  </span>
                  <Button type="button" size="sm" variant="secondary" aria-label={`Unblock ${name}`} onClick={() => void unblock(person)}>Unblock</Button>
                </li>
              );
            })}
          </ul>
        )}
    </section>
  );
}
