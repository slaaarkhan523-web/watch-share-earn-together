import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { PHOTO_MAX_BYTES, bunnyFailureMessage } from "@/lib/upload-rules";

// The Android app is a static bundle with no server of its own, so it sends the compressed photo here.
// This endpoint checks who is signed in, stores the photo on Bunny Storage and saves the post with
// its CDN link. The storage password stays here and is never sent to the phone.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Cache-Control": "no-store",
};
const json = (body: unknown, status: number) => Response.json(body, { status, headers: CORS });

export const Route = createFileRoute("/api/public/photo-upload")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request }) => {
        const header = request.headers.get("authorization") ?? "";
        const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
        if (!token) return json({ error: "Sign in to publish a post." }, 401);
        // Acts as the signed-in person, so the usual posting rules and daily limit apply.
        const db = createClient<Database>(process.env["SUPABASE_URL"] ?? "", process.env["SUPABASE_PUBLISHABLE_KEY"] ?? "", {
          auth: { persistSession: false, autoRefreshToken: false },
          global: { headers: { Authorization: `Bearer ${token}` } },
        });
        const { data: auth, error: authError } = await db.auth.getUser(token);
        if (authError || !auth.user) return json({ error: "Sign in to publish a post." }, 401);
        const userId = auth.user.id;

        if (Number(request.headers.get("content-length") ?? 0) > PHOTO_MAX_BYTES) return json({ error: "This photo is too large. Please choose another photo." }, 413);
        const bytes = await request.arrayBuffer().catch(() => null);
        if (!bytes || bytes.byteLength === 0) return json({ error: "Please choose a photo." }, 400);
        if (bytes.byteLength > PHOTO_MAX_BYTES) return json({ error: "This photo is too large. Please choose another photo." }, 413);
        const start = new Uint8Array(bytes, 0, Math.min(3, bytes.byteLength));
        if (start[0] !== 0xff || start[1] !== 0xd8 || start[2] !== 0xff) return json({ error: "Please choose a photo." }, 400);

        // Same daily limit the database enforces on saving, checked first so no photo is stored in vain.
        const { data: settings } = await db.from("app_public_settings").select("daily_upload_limit").eq("id", 1).maybeSingle();
        const limit = settings?.daily_upload_limit ?? 0;
        if (limit > 0) {
          const dayStart = new Date(); dayStart.setUTCHours(0, 0, 0, 0);
          const { count } = await db.from("videos").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", dayStart.toISOString());
          if ((count ?? 0) >= limit) return json({ error: "Aaj ki limit khatam ho gay" }, 400);
        }

        const storage = await import("@/lib/bunny-storage.server");
        if (!storage.bunnyStorageReady()) {
          console.error("Bunny Storage setting is missing", "BUNNY_STORAGE_PASSWORD");
          return json({ error: "Photo upload is not available right now. Missing server setting: BUNNY_STORAGE_PASSWORD." }, 503);
        }
        const path = storage.photoPath(userId, Date.now());
        const stored = await storage.putBunnyPhoto(path, bytes);
        if (!stored.ok) return json({ error: bunnyFailureMessage("The photo could not be uploaded", stored.status, stored.body, "Bunny Storage") }, 502);

        const url = storage.photoCdnUrl(path);
        const { error } = await db.from("videos").insert({ user_id: userId, title: "", video_url: url, post_type: "photo" });
        if (error) {
          // Never leave a stored photo without its post.
          await storage.deleteBunnyPhoto(path);
          console.error("Photo post could not be saved", error.code, error.message);
          return json({ error: `The photo was uploaded but the post could not be saved: ${error.message}` }, error.code === "P0001" ? 400 : 500);
        }
        return json({ ok: true, url }, 200);
      },
    },
  },
});
