import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { monetizationSettingsSchema, requirementRowSchema } from "./monetization-rules";

const payoutRowSchema = z.object({
  revenue_share_percent: z.coerce.number(),
  provider: z.string(),
  earnings_enabled: z.boolean(),
  min_payout_usd: z.coerce.number(),
  updated_at: z.string().optional(),
  updated_by: z.string().nullable().optional(),
});

const adminSettingsSchema = z.object({
  active: requirementRowSchema.nullable(),
  scheduled: z.array(requirementRowSchema),
  payout: payoutRowSchema.nullable(),
  can_edit: z.boolean(),
  is_super_admin: z.boolean(),
});

const auditValueSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);

const auditEntrySchema = z.object({
  id: z.string(),
  actor_email: z.string().nullable().optional(),
  action: z.string(),
  entity: z.string(),
  previous: z.record(z.string(), auditValueSchema).nullable(),
  next: z.record(z.string(), auditValueSchema).nullable(),
  changed_fields: z.array(z.string()).default([]),
  created_at: z.string(),
});

const isoDateString = z.string().refine(value => !Number.isNaN(Date.parse(value)), "Enter a valid date and time");

function rpcErrorMessage(message: string, fallback: string) {
  if (/admin access|super admin|authorized/i.test(message)) return "You do not have permission to change monetization settings";
  if (/Effective date/i.test(message)) return "The effective date cannot be in the past";
  if (/check constraint|violates/i.test(message)) return "One of the values is out of the allowed range";
  return fallback;
}

/** Admin view: active set, scheduled future sets, payout settings and edit rights. */
export const getMonetizationSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("get_monetization_admin_settings");
    if (error) throw new Error(rpcErrorMessage(error.message, "Could not load monetization settings"));
    return adminSettingsSchema.parse(data);
  });

/** Save a new requirement version (optionally effective in the future). */
export const saveMonetizationSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({
    settings: monetizationSettingsSchema,
    effectiveFrom: isoDateString.nullable().optional(),
  }))
  .handler(async ({ data, context }) => {
    const { data: result, error } = data.effectiveFrom
      ? await context.supabase.rpc("save_monetization_requirements", { p_payload: data.settings, p_effective_from: data.effectiveFrom })
      : await context.supabase.rpc("save_monetization_requirements", { p_payload: data.settings });
    if (error) throw new Error(rpcErrorMessage(error.message, "Could not save monetization requirements"));
    const parsed = z.object({
      version: z.number(),
      effective_from: z.string(),
      changed_fields: z.array(z.string()).default([]),
    }).parse(result);
    return { version: parsed.version, effectiveFrom: parsed.effective_from, changedFields: parsed.changed_fields };
  });

/** Revenue share / provider configuration (super admin only). */
export const saveMonetizationPayoutSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({
    revenueSharePercent: z.number().min(0).max(100),
    provider: z.string().trim().max(60),
    minPayoutUsd: z.number().min(0).max(1000000),
    earningsEnabled: z.boolean(),
  }))
  .handler(async ({ data, context }) => {
    const { data: result, error } = await context.supabase.rpc("save_monetization_payout_settings", {
      p_share_percent: data.revenueSharePercent,
      p_provider: data.provider,
      p_min_payout_usd: data.minPayoutUsd,
      p_earnings_enabled: data.earningsEnabled,
    });
    if (error) throw new Error(rpcErrorMessage(error.message, "Could not save revenue settings"));
    return payoutRowSchema.parse(result);
  });

/** Immutable change history. */
export const getMonetizationAudit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ limit: z.number().int().min(1).max(200).default(50) }))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase.rpc("list_monetization_audit", { p_limit: data.limit });
    if (error) throw new Error(rpcErrorMessage(error.message, "Could not load the audit log"));
    return z.array(auditEntrySchema).parse(rows ?? []);
  });

/** The requirement set currently in force (safe for any signed-in creator). */
export const getActiveMonetizationRequirements = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("monetization_active_requirements");
    if (error) throw new Error("Could not load monetization requirements");
    return requirementRowSchema.nullable().parse(data);
  });

/** Record a single verified view server-side (deduplicated per viewer, video and day). */
export const recordVideoView = createServerFn({ method: "POST" })
  .inputValidator(z.object({
    videoId: z.uuid(),
    viewerKey: z.string().trim().min(8).max(128),
  }))
  .handler(async ({ data }) => {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: result, error } = await supabaseAdmin.rpc("record_video_view", {
        p_video_id: data.videoId,
        p_viewer_key: data.viewerKey,
      });
      if (error) return { counted: false, reason: "unavailable" };
      return z.object({ counted: z.boolean(), reason: z.string().nullable().optional() }).parse(result);
    } catch {
      return { counted: false, reason: "unavailable" };
    }
  });
