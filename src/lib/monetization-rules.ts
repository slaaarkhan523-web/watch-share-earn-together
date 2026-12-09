import { z } from "zod";

/**
 * Monetization requirement rules.
 *
 * These are DEFAULTS and pure helpers only — the authoritative requirement set
 * lives in the database (`monetization_requirements`) and is read through
 * `monetization_active_requirements()`. Nothing here gates a creator; the
 * server decides.
 */

export const monetizationSettingsSchema = z.object({
  min_followers: z.number().int().min(0).max(100000000),
  min_eligible_views: z.number().int().min(0).max(1000000000),
  views_period_days: z.number().int().min(0).max(3650),
  min_likes: z.number().int().min(0).max(1000000000),
  min_active_referrals: z.number().int().min(0).max(1000000),
  referral_inactivity_days: z.number().int().min(1).max(365),
  min_account_age_days: z.number().int().min(0).max(3650),
  min_original_public_videos: z.number().int().min(0).max(1000000),
  applications_enabled: z.boolean(),
  review_mode: z.enum(["manual", "auto_approve"]),
  reapply_after_days: z.number().int().min(0).max(3650),
});

export type MonetizationSettings = z.infer<typeof monetizationSettingsSchema>;

export const requirementRowSchema = monetizationSettingsSchema.extend({
  version: z.number().int(),
  effective_from: z.string(),
  created_at: z.string().optional(),
});

export type RequirementRow = z.infer<typeof requirementRowSchema>;

/** Initial requirement set requested by the product owner (seeded as version 1). */
export const INITIAL_MONETIZATION_SETTINGS: MonetizationSettings = {
  min_followers: 300,
  min_eligible_views: 10000,
  views_period_days: 30,
  min_likes: 2000,
  min_active_referrals: 4,
  referral_inactivity_days: 15,
  min_account_age_days: 180,
  min_original_public_videos: 3,
  applications_enabled: true,
  review_mode: "manual",
  reapply_after_days: 30,
};

export type NumericRequirementField = {
  [K in keyof MonetizationSettings]: MonetizationSettings[K] extends number ? K : never;
}[keyof MonetizationSettings];

export const NUMERIC_REQUIREMENT_FIELDS = [
  "min_followers",
  "min_eligible_views",
  "views_period_days",
  "min_likes",
  "min_active_referrals",
  "referral_inactivity_days",
  "min_account_age_days",
  "min_original_public_videos",
  "reapply_after_days",
] as const satisfies readonly NumericRequirementField[];

export type RequirementField = keyof MonetizationSettings;

export const REQUIREMENT_LABELS: Record<RequirementField, { label: string; unit: string; hint: string }> = {
  min_followers: { label: "Minimum followers", unit: "followers", hint: "Genuine followers only; the follower's account must still exist." },
  min_eligible_views: { label: "Minimum eligible video views", unit: "views", hint: "Verified views inside the measurement window, excluding self views and duplicate views." },
  views_period_days: { label: "View measurement period", unit: "days", hint: "Rolling window used to count eligible views. 0 means lifetime." },
  min_likes: { label: "Minimum likes", unit: "likes", hint: "Self-likes and likes from banned accounts are excluded." },
  min_active_referrals: { label: "Minimum active referrals", unit: "referrals", hint: "Only referrals that stayed active in the latest activity period count." },
  referral_inactivity_days: { label: "Referral inactivity period", unit: "days", hint: "A referral must open the app and publish a new original public video inside every period." },
  min_account_age_days: { label: "Minimum account age", unit: "days", hint: "Measured from the account creation date." },
  min_original_public_videos: { label: "Minimum original public videos", unit: "videos", hint: "Removed, private and reposted videos do not count." },
  applications_enabled: { label: "Accept monetization applications", unit: "", hint: "When off, the Apply button is hidden for every creator." },
  review_mode: { label: "Application review", unit: "", hint: "Manual review by an admin, or auto-approve after the server re-checks eligibility." },
  reapply_after_days: { label: "Re-apply wait after rejection", unit: "days", hint: "How long a creator must wait before applying again after a rejection." },
};

/** Suggested future targets. Selecting one only fills the form — it never activates. */
export const FUTURE_REQUIREMENT_TARGETS: Array<{ id: string; label: string; description: string; values: Partial<MonetizationSettings> }> = [
  {
    id: "growth",
    label: "Growth target",
    description: "500 followers · 3,000 likes · 30,000 views in 30 days · 5 referrals · 180 days",
    values: {
      min_followers: 500,
      min_likes: 3000,
      min_eligible_views: 30000,
      views_period_days: 30,
      min_active_referrals: 5,
      min_account_age_days: 180,
    },
  },
  {
    id: "initial",
    label: "Initial requirement set",
    description: "300 followers · 2,000 likes · 10,000 views · 4 referrals · 180 days · 3 videos",
    values: { ...INITIAL_MONETIZATION_SETTINGS },
  },
];

function timeOf(value: string | Date) {
  return value instanceof Date ? value.getTime() : new Date(value).getTime();
}

/** The active set is the newest row already in effect. Future rows are not active. */
export function selectActiveRequirements<T extends { effective_from: string; version: number }>(
  rows: readonly T[],
  now: Date = new Date(),
): T | null {
  const eligible = rows.filter(row => {
    const at = timeOf(row.effective_from);
    return Number.isFinite(at) && at <= now.getTime();
  });
  if (eligible.length === 0) return null;
  const sorted = [...eligible].sort((a, b) => timeOf(b.effective_from) - timeOf(a.effective_from) || b.version - a.version);
  return sorted[0] ?? null;
}

export function selectScheduledRequirements<T extends { effective_from: string; version: number }>(
  rows: readonly T[],
  now: Date = new Date(),
): T[] {
  return rows
    .filter(row => timeOf(row.effective_from) > now.getTime())
    .sort((a, b) => timeOf(a.effective_from) - timeOf(b.effective_from) || a.version - b.version);
}

export type RequirementChange = {
  field: RequirementField;
  previous: number | boolean | string;
  next: number | boolean | string;
  direction: "increase" | "decrease" | "changed";
};

export function diffRequirements(previous: MonetizationSettings, next: MonetizationSettings): RequirementChange[] {
  const changes: RequirementChange[] = [];
  for (const field of Object.keys(REQUIREMENT_LABELS) as RequirementField[]) {
    const before = previous[field];
    const after = next[field];
    if (before === after) continue;
    const direction = typeof before === "number" && typeof after === "number"
      ? after > before ? "increase" : "decrease"
      : "changed";
    changes.push({ field, previous: before, next: after, direction });
  }
  return changes;
}

/** A change is "major" when it makes eligibility harder or switches the whole flow. */
export function isMajorChange(changes: readonly RequirementChange[]) {
  return changes.some(change => change.direction === "increase" || change.field === "applications_enabled" || change.field === "review_mode");
}

export function isFutureEffective(effectiveFrom: string, now: Date = new Date()) {
  const at = timeOf(effectiveFrom);
  return Number.isFinite(at) && at > now.getTime() + 60_000;
}

export function formatNumber(value: number) {
  return new Intl.NumberFormat("en-US").format(value);
}

export function describeRequirementValue(field: RequirementField, value: number | boolean | string) {
  const meta = REQUIREMENT_LABELS[field];
  if (field === "applications_enabled") return value ? "Enabled" : "Disabled";
  if (field === "review_mode") return value === "auto_approve" ? "Auto-approve" : "Manual review";
  if (field === "views_period_days" && Number(value) === 0) return "Lifetime";
  return `${formatNumber(Number(value))}${meta.unit ? ` ${meta.unit}` : ""}`;
}
