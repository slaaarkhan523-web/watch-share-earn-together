import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Bell, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useApp } from "@/lib/app-context";
import { BottomNav } from "@/components/BottomNav";
import { AuthModal } from "@/components/AuthModal";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { loadPeople, type Person } from "@/lib/social-client";
import { ProfileLink } from "@/components/ProfileLink";
import { PostPreview } from "@/components/PostPreview";
import { UserAvatar } from "@/components/UserAvatar";
import { APP_NOTIFICATION_TYPES, isAppNotification, prependNotification, appAlertFilter } from "@/lib/notification-list";

export const Route = createFileRoute("/notifications")({
  head: () => ({
    meta: [
      { title: "Notifications — Sidoo" },
      { name: "description", content: "Likes, comments, follows, messages and Sidoo Team announcements." },
      { property: "og:title", content: "Notifications — Sidoo" },
      { property: "og:description", content: "Likes, comments, follows, messages and Sidoo Team announcements." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NotificationsPage,
});

function NotificationsPage() {
  const { user, setAuthModalOpen } = useApp();
  const [people, setPeople] = useState(new Map<string, Person>());
  const [items, setItems] = useState<Tables<"notifications">[]>([]);
  useEffect(() => { let live = true; void loadPeople(items.flatMap(n => n.actor_id ? [n.actor_id] : [])).then(p => { if (live) setPeople(p); }).catch(() => { if (live) setPeople(new Map()); }); return () => { live = false; }; }, [items]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const deleteAll = async () => {
    setConfirming(false);
    if (!user) return;
    const { error } = await supabase.from("notifications").delete().eq("user_id", user.id).in("type", APP_NOTIFICATION_TYPES);
    if (error) { toast.error("Notifications could not be deleted"); return; }
    setItems([]);
    toast.success("All notifications deleted");
  };
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    setItems([]);
    setFailed(false);
    if (!user) { setLoading(false); return; }
    let disposed = false;
    setLoading(true);
    const load = () => { void supabase
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .in("type", APP_NOTIFICATION_TYPES)
      .order("created_at", { ascending: false })
      .limit(50)
      .then(({ data, error }) => {
        if (disposed) return;
        setLoading(false);
        setFailed(Boolean(error));
        if (error) return;
        setItems(data ?? []);
        if ((data ?? []).some((n) => !n.is_read)) void supabase.from("notifications").update({ is_read: true }).eq("user_id", user.id).eq("is_read", false).in("type", APP_NOTIFICATION_TYPES);
      }); };
    const channel = supabase.channel(`notification-list-${user.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: appAlertFilter(user.id) }, payload => {
        if (disposed) return;
        const item = payload.new as Tables<"notifications">;
        if (!isAppNotification(item.type)) return;
        setItems(previous => prependNotification(previous, item));
        void supabase.from("notifications").update({ is_read: true }).eq("id", item.id).eq("user_id", user.id);
      }).subscribe(status => { if (status === "SUBSCRIBED") load(); });
    load();
    return () => { disposed = true; void supabase.removeChannel(channel); };
  }, [user?.id, retry]);

  return (
    <div className="mx-auto min-h-screen max-w-lg bg-background px-4 pb-24 pt-5">
      <div className="flex items-center gap-3">
        <Link to="/" aria-label="Back to For You" className="rounded-lg bg-secondary p-2 text-foreground">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-xl font-extrabold text-foreground">Notifications</h1>
        {user && items.length > 0 && <Button size="sm" variant="destructive" className="shrink-0" onClick={() => setConfirming(true)}><Trash2 className="h-4 w-4" />Delete All</Button>}
      </div>
      <div className="mt-4 space-y-2.5">
        {!user ? <Button className="w-full" onClick={() => setAuthModalOpen(true)}>Sign in to see notifications</Button> : loading ? <p className="text-sm text-muted-foreground">Loading notifications…</p> : failed ? <div className="space-y-3"><p className="text-sm text-muted-foreground">Notifications could not be loaded.</p><Button onClick={() => setRetry(value => value + 1)}>Retry</Button></div> : items.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card p-6 text-center text-xs text-muted-foreground">
            <Bell className="mx-auto mb-2 h-6 w-6 text-muted-foreground" />
            No notifications yet.
          </div>
        ) : (
          items.map((n) => (
            <div key={n.id} className="rounded-xl border border-border bg-card p-3.5">
              {n.actor_id && people.get(n.actor_id) && <ProfileLink userId={n.actor_id} name={people.get(n.actor_id)!.display_name || people.get(n.actor_id)!.username} className="mb-2 flex items-center gap-2"><UserAvatar size="sm" name={people.get(n.actor_id)!.display_name || people.get(n.actor_id)!.username} url={people.get(n.actor_id)!.avatar_url} /><span className="text-sm font-bold">{people.get(n.actor_id)!.display_name || people.get(n.actor_id)!.username}</span></ProfileLink>}
              {n.type === "broadcast" && <p className="text-[10px] font-bold uppercase tracking-wide text-primary">Sidoo Team</p>}
              <p className="text-sm font-bold text-foreground">{n.title}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{n.body}</p>
              {n.type === "message" && <Link to="/chats" className="mt-2 inline-block text-xs font-bold text-primary">Open Chats</Link>}
              {n.video_id && <PostPreview id={n.video_id} />}
              <time className="mt-2 block text-[10px] text-muted-foreground">{new Date(n.created_at).toLocaleString()}</time>
            </div>
          ))
        )}
      </div>
      <ConfirmDelete open={confirming} title="Delete all notifications?" body="Every notification in this list will be removed." action="Delete All" onCancel={() => setConfirming(false)} onConfirm={() => void deleteAll()} />
      <BottomNav />
      <AuthModal />
    </div>
  );
}