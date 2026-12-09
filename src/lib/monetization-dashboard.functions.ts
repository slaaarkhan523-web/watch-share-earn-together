import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const nullableString = z.string().nullable().optional();

export const requirementRowStatusSchema = z.object({
  key: z.string(),
  label: z.string(),
  current: z.coerce.number(),
  required: z.coerce.number(),
  unit: z.string().optional(),
  window_days: z.coerce.number().optional(),
});

export type RequirementProgressRow = z.infer<typeof requirementRowStatusSchema>;

const applicationSchema = z
  .object({
    id: z.string(),
    status: z.enum(["pending", "approved", "rejected", "withdrawn"]),
    submitted_at: z.string(),
    reviewed_at: nullableString,
    rejection_reason: nullableString,
    requirements_version: z.coerce.number(),
  })
  .passthrough();

export type CreatorApplication = z.infer<typeof applicationSchema>;

const payoutSchema = z
  .object({
    revenue_share_percent: z.coerce.number(),
    provider: z.string(),
    earnings_enabled: z.boolean(),
    min_payout_usd: z.coerce.number(),
  })
  .passthrough();

const earningsSchema = z
  .object({
    pending_usd: z.coerce.number().default(0),
    approved_usd: z.coerce.number().default(0),
    paid_usd: z.coerce.number().default(0),
    verified_total_usd: z.coerce.number().default(0),
    events: z.coerce.number().default(0),
  })
  .passthrough();

export const creatorStatusSchema = z.object({
  user_id: z.string(),
  requirements_version: z.coerce.number(),
  effective_from: nullableString,
  requirements_rows: z.array(requirementRowStatusSchema),
  metrics: z
    .object({
      followers: z.coerce.number(),
      eligible_views: z.coerce.number(),
      likes: z.coerce.number(),
      account_age_days: z.coerce.number(),
      original_public_videos: z.coerce.number(),
      active_referrals: z.coerce.number(),
    })
    .passthrough(),
  referrals: z
    .object({
      total: z.coerce.number().default(0),
      active: z.coerce.number().default(0),
      inactive: z.coerce.number().default(0),
      pending: z.coerce.number().default(0),
    })
    .passthrough(),
  requirements_met: z.boolean(),
  application: applicationSchema.nullable().optional(),
  creator_status: z.string().default("none"),
  payout: payoutSchema.nullable().optional(),
  earnings: earningsSchema.default({ pending_usd: 0, approved_usd: 0, paid_usd: 0, verified_total_usd: 0, events: 0 }),
  applications_enabled: z.boolean().default(true),
  monetization_active: z.boolean().default(false),
});

export type CreatorMonetizationStatus = z.infer<typeof creatorStatusSchema>;

export const getCreatorMonetizationStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("creator_monetization_status");
    if (error) throw new Error(error.message);
    return creatorStatusSchema.parse(data);
  });

export const syncReferralActivity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("sync_referral_activity");
    if (error) throw new Error(error.message);
    return z
      .object({
        total: z.coerce.number().default(0),
        active: z.coerce.number().default(0),
        inactive: z.coerce.number().default(0),
        pending: z.coerce.number().default(0),
      })
      .passthrough()
      .parse(data ?? {});
  });

export const recordReferralAppOpen = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("record_referral_app_open");
    if (error) return { ok: false, reason: error.message };
    return z.object({ ok: z.boolean(), referrals: z.coerce.number().optional() }).passthrough().parse(data ?? { ok: false });
  });

export const submitMonetizationApplication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("submit_monetization_application");
    if (error) throw new Error(error.message);
    return z
      .object({
        id: z.string(),
        status: z.enum(["pending", "approved", "rejected", "withdrawn"]),
        auto_approved: z.boolean().default(false),
      })
      .parse(data);
  });

const earningEventSchema = z
  .object({
    id: z.string(),
    provider: z.string(),
    event_date: z.string(),
    eligible_views: z.coerce.number(),
    gross_revenue_usd: z.coerce.number(),
    creator_share_percent: z.coerce.number(),
    creator_earnings_usd: z.coerce.number(),
    status: z.enum(["pending", "approved", "paid", "void"]),
    payout_reference: nullableString,
    verified_at: z.string(),
  })
  .passthrough();

export type EarningEvent = z.infer<typeof earningEventSchema>;

export const getCreatorEarningsHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("creator_earnings_history", { p_limit: 50 });
    if (error) throw new Error(error.message);
    return z.array(earningEventSchema).parse(data ?? []);
  });

const adminApplicationSchema = z
  .object({
    id: z.string(),
    user_id: z.string(),
    username: nullableString,
    display_name: nullableString,
    status: z.enum(["pending", "approved", "rejected", "withdrawn"]),
    submitted_at: z.string(),
    reviewed_at: nullableString,
    rejection_reason: nullableString,
    requirements_version: z.coerce.number(),
    metrics: z.record(z.string(), z.unknown()).nullable().optional(),
  })
  .passthrough();

export type AdminApplication = z.infer<typeof adminApplicationSchema>;

export const listMonetizationApplications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ status: z.string().optional() }).parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase.rpc("list_monetization_applications", {
      p_status: data.status ?? undefined,
    });
    if (error) throw new Error(error.message);
    return z.array(adminApplicationSchema).parse(rows ?? []);
  });

export const reviewMonetizationApplication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        approve: z.boolean(),
        reason: z.string().max(1000).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    if (!data.approve && (data.reason ?? "").trim().length < 5) {
      throw new Error("A rejection reason of at least 5 characters is required");
    }
    const { data: result, error } = await context.supabase.rpc("review_monetization_application", {
      p_id: data.id,
      p_approve: data.approve,
      p_reason: data.reason ?? undefined,
    });
    if (error) throw new Error(error.message);
    return z.object({ id: z.string(), status: z.string() }).parse(result);
  });
