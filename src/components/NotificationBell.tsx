import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { useApp } from "@/lib/app-context";
import { supabase } from "@/integrations/supabase/client";
import { APP_NOTIFICATION_TYPES, appAlertFilter } from "@/lib/notification-list";

export function NotificationBell() {
  const { user } = useApp();
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    setUnread(0);
    if (!user) return;
    let disposed = false;
    const load = async () => {
      const { count, error } = await supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("is_read", false).in("type", APP_NOTIFICATION_TYPES);
      if (!disposed && !error) setUnread(count ?? 0);
    };
    void load();
    const channel = supabase.channel(`home-bell-${user.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: appAlertFilter(user.id) }, () => void load())
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "notifications", filter: appAlertFilter(user.id) }, () => void load())
      .subscribe();
    return () => { disposed = true; void supabase.removeChannel(channel); };
  }, [user?.id]);
  return <Link to="/notifications" aria-label="Notifications" className="pointer-events-auto relative flex h-8 w-8 items-center justify-center rounded-full bg-background/70 text-foreground backdrop-blur-md"><Bell className="h-4 w-4" />{unread > 0 && <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-primary px-1 text-center text-[9px] font-bold text-primary-foreground">{unread > 99 ? "99+" : unread}</span>}</Link>;
}