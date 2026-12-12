import { describe, expect, it } from "vitest";
import { computeEarningAnalytics, earningAnalyticsWindow } from "@/lib/earning-rules";

const WEDNESDAY = new Date("2026-12-09T13:45:00Z");

describe("wallet analytics windows", () => {
  it("starts the week on Monday and the day at midnight UTC", () => {
    const { startOfDay, startOfWeek } = earningAnalyticsWindow(WEDNESDAY);
    expect(startOfDay.toISOString()).toBe("2026-12-09T00:00:00.000Z");
    expect(startOfWeek.toISOString()).toBe("2026-12-07T00:00:00.000Z");
  });

  it("keeps a Sunday inside the week that started the previous Monday", () => {
    const { startOfWeek } = earningAnalyticsWindow(new Date("2026-12-13T02:00:00Z"));
    expect(startOfWeek.toISOString()).toBe("2026-12-07T00:00:00.000Z");
  });
});

describe("computeEarningAnalytics", () => {
  const revenue = [
    { usd: 0.4, at: "2026-12-09T08:00:00Z" },
    { usd: 0.3, at: "2026-12-08T22:00:00Z" },
    { usd: 0.5, at: "2026-12-06T23:59:59Z" },
  ];

  it("splits today's earnings from the rest of the week", () => {
    const result = computeEarningAnalytics(revenue, 1200, WEDNESDAY);
    expect(result.todayUsd).toBeCloseTo(0.4, 5);
    expect(result.weekUsd).toBeCloseTo(0.7, 5);
  });

  it("reports total coins earned without mixing it into cash", () => {
    const result = computeEarningAnalytics(revenue, 1200, WEDNESDAY);
    expect(result.totalCoinsEarned).toBe(1200);
  });

  it("never reports negative or non-numeric coin totals", () => {
    expect(computeEarningAnalytics([], -50, WEDNESDAY).totalCoinsEarned).toBe(0);
    expect(computeEarningAnalytics([], Number.NaN, WEDNESDAY).totalCoinsEarned).toBe(0);
  });

  it("returns zeroes when there is no revenue yet", () => {
    const result = computeEarningAnalytics([], 0, WEDNESDAY);
    expect(result).toEqual({ todayUsd: 0, weekUsd: 0, totalCoinsEarned: 0 });
  });
});
