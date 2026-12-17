import { appAlertFilter } from "@/lib/notification-list";
import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";
import { Button } from "@/components/ui/button";

type Popup = { id: string; title: string; body: string };

/** Shows unread "Sidoo Team" announcements as a popup, including ones that arrive live. */
export function NotificationPopup() {
  const { user } = useApp();
  const [queue, setQueue] = useState<Popup[]>([]);

  useEffect(() => {
    if (!user) { setQueue([]); return; }
    void supabase.from("notifications").select("id, title, body").eq("user_id", user.id).eq("type", "broadcast").eq("is_read", false)
      .order("created_at", { ascending: false }).limit(3).then(({ data }) => setQueue(data ?? []));
    const channel = supabase.channel(`notif-${user.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: appAlertFilter(user.id) }, (payload) => {
        const n = payload.new as { id: string; title: string; body: string; type: string };
        if (n.type === "broadcast") setQueue((prev) => [{ id: n.id, title: n.title, body: n.body }, ...prev.filter((p) => p.id !== n.id)]);
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [user]);

  const current = queue[0];
  if (!current) return null;
  const close = () => {
    setQueue((prev) => prev.slice(1));
    void supabase.from("notifications").update({ is_read: true }).eq("id", current.id);
  };
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-background/70 p-4 backdrop-blur-sm" role="dialog" aria-label="Sidoo Team notification">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 text-center">
        <Bell className="mx-auto h-8 w-8 text-primary" />
        <p className="mt-2 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Sidoo Team</p>
        <h2 className="mt-1 text-lg font-extrabold text-foreground">{current.title}</h2>
        <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{current.body}</p>
        <Button className="bg-sidoo-gradient mt-4 w-full text-primary-foreground" onClick={close}>OK</Button>
      </div>
    </div>
  );
}
