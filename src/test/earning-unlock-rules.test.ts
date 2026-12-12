import { describe, expect, it } from "vitest";
import {
  AD_REVENUE_RULES,
  calculateAdRevenue,
  evaluateEarningUnlock,
  isEligibleAdView,
  MIN_WITHDRAW_USD,
  PKR_PER_USD,
  REFERRAL_RULES,
  referralStatus,
  referralActivationCountdown,
  usdToPkr,
} from "../lib/earning-rules";

const complete = { followers: 500, likes: 2000, views: 10000, activeReferrals: 5 };

describe("earning unlock", () => {
  it("requires exactly 500 followers, 2000 likes, 10000 views, and 5 active referrals", () => {
    expect(evaluateEarningUnlock(complete).allMet).toBe(true);
    for (const key of ["followers", "likes", "views", "activeReferrals"] as const) {
      expect(evaluateEarningUnlock({ ...complete, [key]: complete[key] - 1 }).allMet).toBe(false);
    }
  });

  it("shows progress without changing the underlying stats", () => {
    const result = evaluateEarningUnlock({ followers: 120, likes: 800, views: 4000, activeReferrals: 1 });
    expect(result.items.map(({ current, target }) => `${current}/${target}`)).toEqual(["120/500", "800/2000", "4000/10000", "1/5"]);
    expect(result.allMet).toBe(false);
  });
});

describe("referral activity", () => {
  it("waits the full 24 hours and activates at the boundary without profile or video requirements", () => {
    expect(REFERRAL_RULES.activationDelayHours).toBe(24);
    expect(REFERRAL_RULES.firstActivationCoins).toBe(0);
    const activation = "2026-12-13T00:00:00.000Z";
    expect(referralStatus(activation, "2026-12-12T00:00:00.000Z", new Date("2026-12-12T23:59:59.999Z"))).toBe("inactive");
    expect(referralStatus(activation, "2026-12-12T00:00:00.000Z", new Date(activation))).toBe("active");
  });

  it("counts down remaining hours and minutes only before activation", () => {
    expect(referralActivationCountdown("2026-12-13T00:00:00.000Z", new Date("2026-12-12T11:30:00.000Z"))).toBe("Active in 12h 30m");
    expect(referralActivationCountdown("2026-12-13T00:00:00.000Z", new Date("2026-12-13T00:00:00.000Z"))).toBeNull();
  });

  it("becomes inactive after 15 continuous days and active again on a new app open", () => {
    const now = new Date("2026-12-31T00:00:00.000Z");
    expect(referralStatus("2026-01-01T00:00:00.000Z", "2026-12-15T00:00:00.000Z", now)).toBe("inactive");
    expect(referralStatus("2026-01-01T00:00:00.000Z", "2026-12-16T00:00:00.000Z", now)).toBe("inactive");
    expect(referralStatus("2026-01-01T00:00:00.000Z", "2026-12-17T00:00:00.000Z", now)).toBe("active");
    expect(referralStatus("2026-01-01T00:00:00.000Z", now.toISOString(), now)).toBe("active");
  });
});

describe("verified ad cash earnings", () => {
  it("splits $1 from 1000 eligible ad views equally", () => {
    expect(calculateAdRevenue(1000)).toEqual({ totalUsd: 1, creatorUsd: 0.5, adminUsd: 0.5 });
    expect(calculateAdRevenue(4000).creatorUsd).toBe(2);
  });

  it("rejects fake, self, short, and skipped ad views", () => {
    expect(isEligibleAdView(10, false, true, false)).toBe(true);
    expect(isEligibleAdView(0, true, true, false)).toBe(true);
    expect(isEligibleAdView(4, false, true, false)).toBe(false);
    expect(isEligibleAdView(9, false, true, false)).toBe(false);
    expect(isEligibleAdView(10, false, false, false)).toBe(false);
    expect(isEligibleAdView(10, false, true, true)).toBe(false);
    expect(AD_REVENUE_RULES.minimumWatchSeconds).toBe(10);
  });
});

describe("cash withdrawals", () => {
  it("uses a $2 minimum equal to Rs. 550", () => {
    expect(MIN_WITHDRAW_USD).toBe(2);
    expect(usdToPkr(MIN_WITHDRAW_USD)).toBe(550);
    expect(PKR_PER_USD).toBe(275);
  });
});

describe("admin-set earning requirements", () => {
  it("uses the admin's targets instead of the defaults", () => {
    const req = { followers: 100, likes: 300, views: 1000, activeReferrals: 1 };
    expect(evaluateEarningUnlock({ followers: 100, likes: 300, views: 1000, activeReferrals: 1 }, req).allMet).toBe(true);
    expect(evaluateEarningUnlock({ followers: 99, likes: 300, views: 1000, activeReferrals: 1 }, req).allMet).toBe(false);
    expect(evaluateEarningUnlock(complete, { ...req, followers: 600 }).allMet).toBe(false);
  });
});
