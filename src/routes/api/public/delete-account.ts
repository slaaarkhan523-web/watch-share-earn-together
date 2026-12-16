import { createFileRoute } from "@tanstack/react-router";

// The Android app is a static bundle with no server of its own, so "Delete My Account" calls
// this hosted endpoint. The caller is identified only by their own sign-in token.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Cache-Control": "no-store",
};
const json = (body: unknown, status: number) => Response.json(body, { status, headers: CORS });

export const Route = createFileRoute("/api/public/delete-account")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request }) => {
        const header = request.headers.get("authorization") ?? "";
        const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
        if (!token) return json({ error: "Sign in to delete your account." }, 401);
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.auth.getUser(token);
        if (error || !data.user) return json({ error: "Sign in to delete your account." }, 401);
        const { deleteAccount } = await import("@/lib/account.server");
        const result = await deleteAccount(data.user.id);
        return result.ok ? json({ ok: true }, 200) : json({ error: result.error }, result.status);
      },
    },
  },
});
