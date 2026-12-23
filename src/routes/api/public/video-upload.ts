import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { bunnyFailureMessage, uploadBlockReason } from "@/lib/upload-rules";

// The Android app is a static bundle with no server of its own, so it calls this hosted endpoint.
// "create" opens a video on Bunny Stream and signs a direct upload for the signed-in person;
// "publish" lists the uploaded video. The Bunny key stays here and is never sent to the phone.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Cache-Control": "no-store",
};
const json = (body: unknown, status: number) => Response.json(body, { status, headers: CORS });
const title = z.string().trim().min(1).max(150);
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), title, bytes: z.number().int().positive(), seconds: z.number().nonnegative().nullable() }),
  // The phone reports why its direct transfer to Bunny failed, so the reason is kept in the server log.
  z.object({ action: z.literal("report"), videoId: z.string().max(60), status: z.number().int().nullable(), detail: z.string().max(1000) }),
  z.object({
    action: z.literal("publish"),
    videoId: z.string().regex(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i),
    expiration: z.number().int().positive(),
    signature: z.string().regex(/^[0-9a-f]{64}$/),
    title,
    description: z.string().trim().max(2000),
    hashtags: z.array(z.string().max(60)).max(30),
    category: z.string().trim().min(1).max(40),
  }),
]);
const SIGNATURE_SECONDS = 60 * 60;
const UNAVAILABLE = "Video upload is not available right now. Please try again later.";

export const Route = createFileRoute("/api/public/video-upload")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request }) => {
        const header = request.headers.get("authorization") ?? "";
        const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
        if (!token) return json({ error: "Sign in to upload a video." }, 401);
        const key = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? "";
        // Acts as the signed-in person, so the usual upload rules and daily limit apply.
        const db = createClient<Database>(process.env["SUPABASE_URL"] ?? "", key, {
          auth: { persistSession: false, autoRefreshToken: false },
          global: { headers: { Authorization: `Bearer ${token}` } },
        });
        const { data: auth, error: authError } = await db.auth.getUser(token);
        if (authError || !auth.user) return json({ error: "Sign in to upload a video." }, 401);
        const userId = auth.user.id;

        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return json({ error: "Please check the video details and try again." }, 400);
        const input = parsed.data;

        if (input.action === "report") {
          console.error("Bunny upload failed on the device", { userId, videoId: input.videoId, status: input.status, detail: input.detail });
          return json({ ok: true }, 200);
        }

        const bunny = await import("@/lib/bunny.server");
        const cfg = bunny.bunnyConfig();
        if (!cfg) {
          const missing = bunny.missingBunnySettings().join(", ");
          console.error("Bunny Stream settings are missing", missing);
          return json({ error: `${UNAVAILABLE} Missing server setting: ${missing}.` }, 503);
        }

        if (input.action === "create") {
          const blocked = uploadBlockReason(input.seconds, input.bytes);
          if (blocked) return json({ error: blocked }, 400);
          // Same daily limit the database enforces on publish, checked first so nobody uploads a file in vain.
          const { data: settings } = await db.from("app_public_settings").select("daily_upload_limit").eq("id", 1).maybeSingle();
          const limit = settings?.daily_upload_limit ?? 0;
          if (limit > 0) {
            const dayStart = new Date(); dayStart.setUTCHours(0, 0, 0, 0);
            const { count } = await db.from("videos").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", dayStart.toISOString());
            if ((count ?? 0) >= limit) return json({ error: "Aaj ki limit khatam ho gay" }, 400);
          }
          const created = await bunny.createBunnyVideo(cfg, input.title);
          if (!created.ok) return json({ error: bunnyFailureMessage("The upload could not be started", created.status, created.body) }, 502);
          const videoId = created.videoId;
          const expiration = Math.floor(Date.now() / 1000) + SIGNATURE_SECONDS;
          const signature = await bunny.tusSignature(cfg.libraryId, cfg.apiKey, expiration, videoId);
          return json({ videoId, libraryId: cfg.libraryId, expiration, signature }, 200);
        }

        // Only the person who was handed the upload signature for this video can publish it.
        const NOT_FOUND = "This upload was not found. Please upload the video again.";
        if (input.signature !== await bunny.tusSignature(cfg.libraryId, cfg.apiKey, input.expiration, input.videoId)) return json({ error: NOT_FOUND }, 403);
        const video = await bunny.getBunnyVideo(cfg, input.videoId);
        if (!video) return json({ error: NOT_FOUND }, 403);
        const { data: existing } = await db.from("videos").select("id").eq("bunny_video_id", input.videoId).maybeSingle();
        if (existing) return json({ ok: true }, 200);
        const remove = () => bunny.deleteBunnyVideo(cfg, input.videoId);
        // 5 = Bunny could not process the file, 6 = the upload did not finish.
        if (video.status === 5 || video.status === 6) { await remove(); return json({ error: "Bunny Stream could not process this video. Please try another file." }, 422); }
        // Bunny reports the length once it has read the file; before that only the phone's check applies.
        const tooBig = uploadBlockReason(video.length > 0 ? video.length : null, 0);
        if (tooBig) { await remove(); return json({ error: tooBig }, 400); }

        const { error } = await db.from("videos").insert({
          user_id: userId,
          title: input.title,
          description: input.description,
          hashtags: input.hashtags,
          category: input.category,
          music_name: "Original Sound",
          video_url: bunny.playbackUrl(cfg.cdnHost, input.videoId),
          bunny_video_id: input.videoId,
        });
        if (error) {
          if (error.code === "23505") return json({ ok: true }, 200);
          await remove();
          // P0001 carries the app's own wording, such as the daily upload limit.
          return json({ error: error.code === "P0001" ? error.message : "The video was uploaded but could not be published. Please try again." }, error.code === "P0001" ? 400 : 500);
        }
        return json({ ok: true }, 200);
      },
    },
  },
});
