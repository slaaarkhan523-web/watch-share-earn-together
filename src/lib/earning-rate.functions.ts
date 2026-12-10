import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
const rateSchema = z.number().min(0).max(1).finite();
export const getPrivateEarningRates = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { authorizeAdmin } = await import("./admin.server");
  await authorizeAdmin(context.supabase, context.userId, "settings");
  const { data, error } = await context.supabase.from("earning_rate_settings").select("creator_rate_usd").eq("id", 1).single();
  if (error) throw new Error("Could not load earning rate"); return data;
});
export const getPrivateUserRate = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(z.object({ userId: z.uuid() })).handler(async ({ context, data }) => {
  const { authorizeAdmin } = await import("./admin.server"); await authorizeAdmin(context.supabase, context.userId, "settings");
  const { data: rate, error } = await context.supabase.from("user_earning_rates").select("creator_rate_usd").eq("user_id", data.userId).maybeSingle();
  if (error) throw new Error("Could not load user rate"); return { rate: rate?.creator_rate_usd ?? null };
});
export const savePrivateEarningRate = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ userId: z.uuid().optional(), rate: rateSchema.nullable() }).refine(d => Boolean(d.userId) || d.rate !== null, "Choose a global rate"))
  .handler(async ({ data, context }) => {
    const { authorizeAdmin } = await import("./admin.server"); await authorizeAdmin(context.supabase, context.userId, "settings");
    if (data.userId) {
      const result = data.rate === null ? await context.supabase.from("user_earning_rates").delete().eq("user_id", data.userId) : await context.supabase.from("user_earning_rates").upsert({ user_id: data.userId, creator_rate_usd: data.rate });
      if (result.error) throw new Error("Could not save user rate");
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.from("profiles").update({ updated_at: new Date().toISOString() }).eq("id", data.userId);
    } else {
      const { error } = await context.supabase.from("earning_rate_settings").update({ creator_rate_usd: data.rate! }).eq("id", 1).select("id").single();
      if (error) throw new Error("Could not save global rate");
    }
    await context.supabase.from("app_settings").update({ updated_at: new Date().toISOString() }).eq("id", 1);
    return { ok: true };
  });
