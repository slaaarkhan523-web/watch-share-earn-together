import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

// Uploaded profile photos are public content, but the workspace forbids public buckets.
// This read-only address serves only the generated avatar files; uploads and deletes
// still go through the owner-only storage policies.
const AvatarPath = z.string().regex(
  /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.[a-z0-9]{1,10}$/i,
);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "content-type",
};
const missing = () => new Response("Photo not found", { status: 404, headers: CORS });

export const Route = createFileRoute("/api/public/avatar/$")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      GET: async ({ params }) => {
        const parsed = AvatarPath.safeParse(params._splat);
        if (!parsed.success) return missing();
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data, error } = await supabaseAdmin.storage.from("avatars").download(parsed.data);
          if (error || !data || !data.type.startsWith("image/")) return missing();
          return new Response(await data.arrayBuffer(), {
            status: 200,
            headers: {
              ...CORS,
              "Content-Type": data.type,
              "Cache-Control": "public, max-age=300",
              "X-Content-Type-Options": "nosniff",
              "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
            },
          });
        } catch {
          return new Response("Photo unavailable", { status: 503, headers: CORS });
        }
      },
    },
  },
});
