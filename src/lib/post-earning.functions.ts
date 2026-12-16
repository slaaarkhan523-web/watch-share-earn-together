import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getPostEarnings = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.rpc("get_post_earnings");
  if (error) throw new Error("Could not load post earnings");
  return z.array(z.object({ videoId: z.string(), earnedUsd: z.number() })).parse(data);
});

export const getOwnPost = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ videoId: z.uuid() }))
  .handler(async ({ data, context }) => {
    const { data: video, error } = await context.supabase.from("videos").select("id,title,description,views_count,likes_count").eq("id", data.videoId).eq("user_id", context.userId).single();
    if (error) throw new Error("This post is unavailable or does not belong to you");
    const { data: earnedUsd, error: earningError } = await context.supabase.rpc("get_single_post_earning", { p_video_id: data.videoId });
    if (earningError) throw new Error("Could not load this post's earnings");
    return { ...video, earnedUsd };
  });
