import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getMyBoosts = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.from("boosts").select("id,kind,video_id,expires_at,cancelled_at").eq("user_id", context.userId).is("cancelled_at", null).gt("expires_at", new Date().toISOString()).order("expires_at", { ascending: false }).limit(2);
  if (error) throw new Error("Could not load boosts"); return data ?? [];
});
export const buyBoost = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ kind: z.enum(["profile", "post"]), hours: z.number().int(), videoId: z.uuid().optional() }))
  .handler(async ({ data, context }) => {
    const { data: id, error } = await context.supabase.rpc("buy_boost", { p_kind: data.kind, p_hours: data.hours, ...(data.videoId ? { p_video_id: data.videoId } : {}) });
    if (error) throw new Error(error.message); return { id };
  });
export const cancelBoost = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.uuid() }))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("cancel_boost", { p_id: data.id });
    if (error) throw new Error(error.message); return { ok: true };
  });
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
