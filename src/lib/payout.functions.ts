import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const kind = z.enum(["bank", "easypaisa", "jazzcash"]);

export const getPayoutSources = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { authorizeAdmin } = await import("./admin.server");
  const access = await authorizeAdmin(context.supabase, context.userId, "withdraws");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("payout_sources").select("*").order("kind");
  if (error) throw new Error("Could not load payout sources");
  return { canEdit: access.mainAdmin, sources: (data ?? []).map(({ api_key, ...s }) => ({ ...s, kind: kind.parse(s.kind), balance_pkr: Number(s.balance_pkr), api_key_set: api_key.length > 0, account_number: access.mainAdmin ? s.account_number : "" })) };
});

export const savePayoutSource = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ kind, select: z.boolean(), bank_name: z.string().trim().max(100), account_title: z.string().trim().max(100), account_number: z.string().trim().max(40), merchant_id: z.string().trim().max(100), api_key: z.string().trim().max(500).optional(), balance_pkr: z.number().min(0).max(1e10) }))
  .handler(async ({ data, context }) => {
    const { authorizeAdmin } = await import("./admin.server");
    await authorizeAdmin(context.supabase, context.userId, "settings");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { kind: k, select, api_key, ...fields } = data;
    if (select) { const { error } = await supabaseAdmin.from("payout_sources").update({ is_selected: false }).neq("kind", k); if (error) throw new Error("Could not switch source"); }
    const { error } = await supabaseAdmin.from("payout_sources").update({ ...fields, ...(api_key ? { api_key } : {}), ...(select ? { is_selected: true } : {}), updated_at: new Date().toISOString() }).eq("kind", k).select("kind").single();
    if (error) throw new Error("Could not save payout source");
    return { ok: true };
  });
