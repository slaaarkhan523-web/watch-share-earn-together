import { describe, expect, it } from "vitest";

import { MIGRATIONS, planPendingMigrations, type Migration } from "@/lib/migration-plan";

const sample: Migration[] = [
  { name: "0007_monetization_core", sql: "create table a ();" },
  { name: "0008_monetization_referrals_applications", sql: "create table b ();" },
];

describe("migration registry", () => {
  it("registers the two monetization migrations with their SQL embedded", () => {
    expect(MIGRATIONS.map((m) => m.name)).toEqual([
      "0007_monetization_core",
      "0008_monetization_referrals_applications",
    ]);
    for (const migration of MIGRATIONS) {
      expect(migration.sql.length).toBeGreaterThan(500);
    }
  });

  it("embeds the real DDL rather than a placeholder", () => {
    const core = MIGRATIONS.find((m) => m.name === "0007_monetization_core");
    const referrals = MIGRATIONS.find((m) => m.name === "0008_monetization_referrals_applications");
    expect(core?.sql).toContain("public.monetization_requirements");
    expect(core?.sql).toContain("public.record_video_view");
    expect(referrals?.sql).toContain("public.monetization_applications");
    expect(referrals?.sql).toContain("public.creator_monetization_status");
  });

  it("never registers the base schema it does not own", () => {
    expect(MIGRATIONS.some((m) => m.name.startsWith("0000"))).toBe(false);
    expect(MIGRATIONS.some((m) => m.name.startsWith("0006"))).toBe(false);
  });
});

describe("planPendingMigrations", () => {
  it("returns everything on a fresh database, in declaration order", () => {
    expect(planPendingMigrations(sample, []).map((m) => m.name)).toEqual(sample.map((m) => m.name));
  });

  it("skips migrations already recorded in the ledger", () => {
    expect(planPendingMigrations(sample, ["0007_monetization_core"]).map((m) => m.name)).toEqual([
      "0008_monetization_referrals_applications",
    ]);
  });

  it("is a no-op when the ledger is complete (re-runs must not repeat DDL)", () => {
    expect(planPendingMigrations(sample, sample.map((m) => m.name))).toEqual([]);
  });

  it("ignores unknown ledger rows from other tooling", () => {
    expect(
      planPendingMigrations(sample, ["0003_sidoo_admin_panel_config_permissions", "0007_monetization_core"])
        .map((m) => m.name),
    ).toEqual(["0008_monetization_referrals_applications"]);
  });

  it("tolerates surrounding whitespace in ledger names", () => {
    expect(planPendingMigrations(sample, [" 0007_monetization_core "]).map((m) => m.name)).toEqual([
      "0008_monetization_referrals_applications",
    ]);
  });

  it("never returns an empty-SQL entry", () => {
    expect(planPendingMigrations([{ name: "empty", sql: "   \n " }], [])).toEqual([]);
  });
});
