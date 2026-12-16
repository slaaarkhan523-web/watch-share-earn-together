import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { ONESIGNAL_APP_ID } from "@/lib/onesignal-native";
import { isAppNotification } from "@/lib/notification-list";

// Called by the notifications insert trigger with only the alert id.
// The row is re-read server-side and pushed once (pushed_at), so callers cannot forge content.
export const Route = createFileRoute("/api/public/push-notify")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = z.object({ id: z.string().uuid() }).safeParse(await request.json().catch(() => null));
        if (!parsed.success) return new Response("Bad request", { status: 400 });
        const key = process.env["ONESIGNAL_REST_API_KEY"];
        if (!key) return new Response("Not configured", { status: 503 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: row } = await supabaseAdmin
          .from("notifications")
          .update({ pushed_at: new Date().toISOString() })
          .eq("id", parsed.data.id)
          .is("pushed_at", null)
          .select("user_id,title,body,type")
          .maybeSingle();
        if (!row) return new Response("ok");
        // Phone alerts are only for the social kinds the app shows; other updates stay on the website.
        if (!isAppNotification(row.type)) return new Response("ok");
        const res = await fetch("https://api.onesignal.com/notifications?c=push", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Key ${key}` },
          body: JSON.stringify({
            app_id: ONESIGNAL_APP_ID,
            target_channel: "push",
            include_aliases: { external_id: [row.user_id] },
            headings: { en: row.title || "Sidoo" },
            contents: { en: row.body || row.title || "New notification" },
            data: { type: row.type },
          }),
        });
        if (!res.ok) console.error(`OneSignal push failed [${res.status}]: ${await res.text()}`);
        return new Response("ok");
      },
    },
  },
});
