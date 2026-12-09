import { describe, expect, it } from "vitest";
import {
  FUTURE_REQUIREMENT_TARGETS,
  INITIAL_MONETIZATION_SETTINGS,
  describeRequirementValue,
  diffRequirements,
  isFutureEffective,
  isMajorChange,
  monetizationSettingsSchema,
  requirementRowSchema,
  selectActiveRequirements,
  selectScheduledRequirements,
} from "@/lib/monetization-rules";

const base = { ...INITIAL_MONETIZATION_SETTINGS };

function row(version: number, effectiveFrom: string, overrides: Partial<typeof base> = {}) {
  return { ...base, ...overrides, version, effective_from: effectiveFrom };
}

describe("initial requirement set", () => {
  it("matches the requested launch values", () => {
    expect(INITIAL_MONETIZATION_SETTINGS).toMatchObject({
      min_followers: 300,
      min_eligible_views: 10000,
      min_likes: 2000,
      min_active_referrals: 4,
      min_account_age_days: 180,
      min_original_public_videos: 3,
      referral_inactivity_days: 15,
    });
  });

  it("keeps future targets configurable but not active", () => {
    const growth = FUTURE_REQUIREMENT_TARGETS.find(target => target.id === "growth");
    expect(growth?.values).toMatchObject({ min_followers: 500, min_likes: 3000, min_eligible_views: 30000, views_period_days: 30, min_active_referrals: 5 });
    // Presets never mutate the active set.
    expect(INITIAL_MONETIZATION_SETTINGS.min_followers).toBe(300);
  });
});

describe("active requirement selection", () => {
  const now = new Date("2026-06-01T12:00:00.000Z");

  it("uses the newest set already in effect", () => {
    const rows = [
      row(1, "2026-01-01T00:00:00.000Z", { min_followers: 300 }),
      row(2, "2026-05-01T00:00:00.000Z", { min_followers: 400 }),
      row(3, "2026-09-01T00:00:00.000Z", { min_followers: 500 }),
    ];
    expect(selectActiveRequirements(rows, now)?.version).toBe(2);
  });

  it("never activates a future requirement set early", () => {
    const rows = [row(1, "2026-01-01T00:00:00.000Z"), row(2, "2026-09-01T00:00:00.000Z", { min_followers: 500 })];
    expect(selectActiveRequirements(rows, now)?.min_followers).toBe(300);
    expect(selectScheduledRequirements(rows, now).map(r => r.version)).toEqual([2]);
  });

  it("returns null when nothing is in effect yet", () => {
    expect(selectActiveRequirements([row(1, "2026-09-01T00:00:00.000Z")], now)).toBeNull();
  });

  it("sorts scheduled sets by start date", () => {
    const rows = [row(3, "2026-12-01T00:00:00.000Z"), row(2, "2026-07-01T00:00:00.000Z")];
    expect(selectScheduledRequirements(rows, now).map(r => r.version)).toEqual([2, 3]);
  });
});

describe("requirement validation", () => {
  it("accepts the initial values", () => {
    expect(monetizationSettingsSchema.safeParse(base).success).toBe(true);
  });

  it("rejects negative thresholds and an out-of-range inactivity period", () => {
    expect(monetizationSettingsSchema.safeParse({ ...base, min_followers: -1 }).success).toBe(false);
    expect(monetizationSettingsSchema.safeParse({ ...base, referral_inactivity_days: 0 }).success).toBe(false);
    expect(monetizationSettingsSchema.safeParse({ ...base, referral_inactivity_days: 400 }).success).toBe(false);
    expect(monetizationSettingsSchema.safeParse({ ...base, views_period_days: 5000 }).success).toBe(false);
  });

  it("rejects an unknown review mode", () => {
    expect(monetizationSettingsSchema.safeParse({ ...base, review_mode: "whatever" }).success).toBe(false);
  });

  it("parses a database requirement row", () => {
    const parsed = requirementRowSchema.safeParse(row(4, "2026-05-01T00:00:00.000Z"));
    expect(parsed.success).toBe(true);
  });
});

describe("change detection", () => {
  it("reports increases and decreases with direction", () => {
    const next = { ...base, min_followers: 500, min_likes: 1500 };
    const changes = diffRequirements(base, next);
    expect(changes).toHaveLength(2);
    expect(changes.find(c => c.field === "min_followers")?.direction).toBe("increase");
    expect(changes.find(c => c.field === "min_likes")?.direction).toBe("decrease");
  });

  it("treats a pure decrease as non-major and an increase as major", () => {
    expect(isMajorChange(diffRequirements(base, { ...base, min_likes: 1000 }))).toBe(false);
    expect(isMajorChange(diffRequirements(base, { ...base, min_likes: 3000 }))).toBe(true);
    expect(isMajorChange(diffRequirements(base, { ...base, applications_enabled: false }))).toBe(true);
  });

  it("finds no changes when nothing changed", () => {
    expect(diffRequirements(base, { ...base })).toEqual([]);
  });
});

describe("effective dates", () => {
  const now = new Date("2026-06-01T12:00:00.000Z");

  it("detects future dates and rejects past ones", () => {
    expect(isFutureEffective("2026-07-01T00:00:00.000Z", now)).toBe(true);
    expect(isFutureEffective("2026-05-01T00:00:00.000Z", now)).toBe(false);
  });
});

describe("value descriptions", () => {
  it("renders units and special cases", () => {
    expect(describeRequirementValue("min_followers", 300)).toBe("300 followers");
    expect(describeRequirementValue("views_period_days", 0)).toBe("Lifetime");
    expect(describeRequirementValue("applications_enabled", false)).toBe("Disabled");
    expect(describeRequirementValue("review_mode", "auto_approve")).toBe("Auto-approve");
  });
});
