import { describe, expect, it } from "vitest";
import { BOOST_PACKAGES, boostActive, boostTimeLeft, boostPurchaseAllowed, effectiveStreak } from "@/lib/boost-rules";
import { getCheckinReward } from "@/lib/coin-rules";
import { futureAdRevenue } from "@/lib/earning-rules";

describe("claim-only streak", () => {
  it("pays the exact first seven days then fixed 500 daily", () => {
    expect(Array.from({ length: 9 }, (_, i) => getCheckinReward(i + 1))).toEqual([50, 100, 150, 200, 300, 400, 500, 500, 500]);
  });
  it("resets after a missed day without counting watched videos", () => {
    const now = new Date("2026-12-10T12:00:00Z");
    expect(effectiveStreak("2026-12-08", 7, now)).toBe(0);
    expect(effectiveStreak("2026-12-09", 7, now)).toBe(7);
    expect(effectiveStreak("2026-12-10", 8, now)).toBe(8);
  });
});
describe("boost rules", () => {
  it("offers the exact hour/coin packages", () => {
    expect(BOOST_PACKAGES.map(p => [p.hours, p.coins])).toEqual([[1,250],[3,500],[6,800],[12,1200],[24,1500]]);
  });
  it("rejects insufficient coins at every package price", () => {
    for (const p of BOOST_PACKAGES) {
      expect(boostPurchaseAllowed(p.coins - 1, p.hours, "profile", false, false)).toEqual({ allowed: false, reason: "Not Enough Coins - Watch Ad or Claim Streak" });
      expect(boostPurchaseAllowed(p.coins, p.hours, "profile", false, false).allowed).toBe(true);
    }
  });
  it("allows only one active post boost and only one's own post", () => {
    expect(boostPurchaseAllowed(1500, 1, "post", true, true).allowed).toBe(false);
    expect(boostPurchaseAllowed(1500, 1, "post", false, false).allowed).toBe(false);
    expect(boostPurchaseAllowed(1500, 1, "post", false, true).allowed).toBe(true);
  });
  it("removes expiry and cancellation from promotion", () => {
    const now = Date.parse("2026-12-10T12:00:00Z");
    expect(boostActive("2026-12-10T12:01:00Z", null, now)).toBe(true);
    expect(boostActive("2026-12-10T12:00:00Z", null, now)).toBe(false);
    expect(boostActive("2026-12-10T13:00:00Z", "2026-12-10T11:00:00Z", now)).toBe(false);
    expect(boostTimeLeft("2026-12-10T13:30:00Z", now)).toBe("1h 30m left");
  });
});
describe("future verified ad rates", () => {
  it("matches the platform to the creator rate", () => {
    expect(futureAdRevenue(0.0005, null, 1000)).toEqual({ creatorUsd: 0.5, adminUsd: 0.5, totalUsd: 1 });
    expect(futureAdRevenue(0.002, null, 1000)).toEqual({ creatorUsd: 2, adminUsd: 2, totalUsd: 4 });
  });
  it("uses per-user overrides including zero earning", () => {
    expect(futureAdRevenue(0.002, 0.0003, 1000).creatorUsd).toBe(0.3);
    expect(futureAdRevenue(0.002, 0, 1000).totalUsd).toBe(0);
  });
});
