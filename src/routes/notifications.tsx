import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Bell } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useApp } from "@/lib/app-context";
import { BottomNav } from "@/components/BottomNav";
import { appTitle } from "@/lib/brand";

export const Route = createFileRoute("/notifications")({
  head: () => ({
    meta: [
      { title: appTitle("Notifications") },
      { name: "description", content: "Likes, comments, follows, creator approvals, and withdraw updates on Sidoo." },
      { property: "og:title", content: appTitle("Notifications") },
      { property: "og:description", content: "Likes, comments, follows, creator approvals, and withdraw updates on Sidoo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NotificationsPage,
});

function NotificationsPage() {
  const { user } = useApp();
  const [items, setItems] = useState<Tables<"notifications">[]>([]);

  useEffect(() => {
    if (!user) return;
    void supabase
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(30)
      .then(({ data }) => setItems(data ?? []));
  }, [user]);

  return (
    <div className="mx-auto min-h-screen max-w-lg bg-background px-4 pb-24 pt-5">
      <div className="flex items-center gap-3">
        <Link to="/profile" className="rounded-lg bg-secondary p-2 text-foreground">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <h1 className="text-xl font-extrabold text-foreground">Notifications</h1>
      </div>
      <div className="mt-4 space-y-2.5">
        {items.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card p-6 text-center text-xs text-muted-foreground">
            <Bell className="mx-auto mb-2 h-6 w-6 text-muted-foreground" />
            No notifications yet.
          </div>
        ) : (
          items.map((n) => (
            <div key={n.id} className="rounded-xl border border-border bg-card p-3.5">
              <p className="text-sm font-bold text-foreground">{n.title}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{n.body}</p>
            </div>
          ))
        )}
      </div>
      <BottomNav />
    </div>
  );
}