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
  z.object({ action: z.literal("create"), requestId: z.string().uuid().optional(), title, bytes: z.number().int().positive(), seconds: z.number().nonnegative().nullable() }),
  // The phone reports why its direct transfer to Bunny failed, so the reason is kept in the server log.
  z.object({ action: z.literal("report"), videoId: z.string().max(60), status: z.number().int().nullable(), detail: z.string().max(1000) }),
  z.object({
    action: z.literal("publish"),
    videoId: z.string().regex(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i),
    expiration: z.number().int().positive(),
    signature: z.string().regex(/^[0-9a-f]{64}$/),
    thumbnailUrl: z.string().url().optional(),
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
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        if (input.action === "create") {
          const blocked = uploadBlockReason(input.seconds, input.bytes);
          if (blocked) return json({ error: blocked }, 400);
          const { data: allowances, error: allowanceError } = await db.rpc("get_post_allowances");
          if (allowanceError) return json({ error: "Today's remaining posts could not load. Please retry." }, 503);
          if (!allowances?.some(row => row.post_type === "video" && row.remaining > 0)) return json({ error: "You have used today's video post. You can post again tomorrow." }, 400);

          const requestId = input.requestId ?? crypto.randomUUID();
          const { data: previous } = await supabaseAdmin.from("video_upload_tickets").select("user_id,bunny_video_id").eq("id", requestId).maybeSingle();
          if (previous && previous.user_id !== userId) return json({ error: "This upload belongs to another account." }, 403);
          let videoId = previous?.bunny_video_id;
          if (!videoId) {
            if (previous) return json({ error: "The upload is being prepared. Please retry shortly." }, 409);
            const { error: reserved } = await supabaseAdmin.from("video_upload_tickets").insert({ id: requestId, user_id: userId });
            if (reserved) return json({ error: "The upload is being prepared. Please retry shortly." }, reserved.code === "23505" ? 409 : 503);
            const created = await bunny.createBunnyVideo(cfg, input.title);
            if (!created.ok) {
              await supabaseAdmin.from("video_upload_tickets").delete().eq("id", requestId).eq("user_id", userId);
              return json({ error: bunnyFailureMessage("The upload could not be started", created.status, created.body) }, 502);
            }
            videoId = created.videoId;
            const { error: saved } = await supabaseAdmin.from("video_upload_tickets").update({ bunny_video_id: videoId }).eq("id", requestId).eq("user_id", userId);
            if (saved) { await bunny.deleteBunnyVideo(cfg, videoId); await supabaseAdmin.from("video_upload_tickets").delete().eq("id", requestId).eq("user_id", userId); return json({ error: UNAVAILABLE }, 503); }
          }
          const expiration = Math.floor(Date.now() / 1000) + SIGNATURE_SECONDS;
          const signature = await bunny.tusSignature(cfg.libraryId, cfg.apiKey, expiration, videoId);
          return json({ videoId, libraryId: cfg.libraryId, expiration, signature }, 200);
        }

        // Only the person who was handed the upload signature for this video can publish it.
        const NOT_FOUND = "This upload was not found. Please upload the video again.";
        const { data: owner } = await supabaseAdmin.from("video_upload_tickets").select("user_id").eq("bunny_video_id", input.videoId).maybeSingle();
        if (owner?.user_id !== userId) return json({ error: NOT_FOUND }, 403);
        if (input.signature !== await bunny.tusSignature(cfg.libraryId, cfg.apiKey, input.expiration, input.videoId)) return json({ error: NOT_FOUND }, 403);
        const video = await bunny.getBunnyVideo(cfg, input.videoId);
        if (!video) return json({ error: NOT_FOUND }, 403);
        const { data: existing } = await db.from("videos").select("id").eq("bunny_video_id", input.videoId).maybeSingle();
        if (existing) return json({ ok: true }, 200);
        const remove = () => bunny.deleteBunnyVideo(cfg, input.videoId);
        // 5 = Bunny could not process the file, 6 = the upload did not finish.
        if (video.status === 5 || video.status === 6) return json({ error: "Bunny Stream could not process this video. Please try another file." }, 422);
        // Status 4 is Ready. Never list an unfinished or still-encoding video in the feed.
        if (video.status !== 4) return json({ ready: false }, 202);
        const tooBig = uploadBlockReason(video.length > 0 ? video.length : null, 0);
        if (tooBig) { await remove(); return json({ error: tooBig }, 400); }

        const thumbnailUrl = input.thumbnailUrl;
        if (thumbnailUrl && thumbnailUrl !== `https://sidoo-pictures.b-cdn.net/thumbnails/${userId}/${input.videoId}.jpg`) return json({error:"Invalid thumbnail reference."},403);
        const { error } = await db.from("videos").insert({
          user_id: userId,
          title: input.title,
          description: input.description,
          hashtags: input.hashtags,
          category: input.category,
          music_name: "Original Sound",
          video_url: bunny.playbackUrl(cfg.cdnHost, input.videoId),
          bunny_video_id: input.videoId,
          thumbnail_url: thumbnailUrl ?? bunny.playbackUrl(cfg.cdnHost,input.videoId).replace("playlist.m3u8","thumbnail.jpg"),
        });
        if (error) {
          if (error.code === "23505") return json({ ok: true }, 200);
          // P0001 carries the app's own wording, such as the daily upload limit.
          return json({ error: error.code === "P0001" ? error.message : "The video was uploaded but could not be published. Please try again." }, error.code === "P0001" ? 400 : 500);
        }
        return json({ ok: true }, 200);
      },
    },
  },
});
