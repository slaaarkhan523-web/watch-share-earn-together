export { VIEWER_RULES, getCheckinReward } from "./coin-rules";

export const EARNING_UNLOCK_REQUIREMENTS = {
  followers: 500,
  likes: 2000,
  views: 10000,
  activeReferrals: 5,
} as const;

export const REFERRAL_RULES = {
  activationDelayHours: 24,
  inactiveAfterDays: 15,
  firstActivationCoins: 0,
} as const;

export const AD_REVENUE_RULES = {
  eligibleViewsPerDollar: 1000,
  creatorSharePercent: 50,
  adminSharePercent: 50,
  minimumWatchSeconds: 10,
} as const;

export const MIN_WITHDRAW_USD = 2;
export const PKR_PER_USD = 275;

export type EarningStats = {
  followers: number;
  likes: number;
  views: number;
  activeReferrals: number;
};

export function usdToPkr(usd: number): number {
  if (!Number.isFinite(usd) || usd <= 0) return 0;
  return Number((usd * PKR_PER_USD).toFixed(2));
}

export type EarningRequirements = { followers: number; likes: number; views: number; activeReferrals: number };

export function evaluateEarningUnlock(stats: EarningStats, req: EarningRequirements = EARNING_UNLOCK_REQUIREMENTS) {
  const definitions = [
    { key: "followers", label: "Followers", current: stats.followers, target: req.followers },
    { key: "likes", label: "Likes", current: stats.likes, target: req.likes },
    { key: "views", label: "Views", current: stats.views, target: req.views },
    { key: "activeReferrals", label: "Referrals", current: stats.activeReferrals, target: req.activeReferrals },
  ] as const;
  const items = definitions.map((item) => ({
    ...item,
    current: Math.max(0, item.current),
    percent: item.target <= 0 ? 100 : Math.min(100, Math.round((Math.max(0, item.current) / item.target) * 100)),
    met: item.current >= item.target,
  }));
  return { items, allMet: items.every((item) => item.met) };
}

export function referralStatus(activationAt: string | null, lastActiveAt: string, now = new Date()): "active" | "inactive" {
  if (!activationAt || !Number.isFinite(new Date(activationAt).getTime()) || new Date(activationAt).getTime() > now.getTime()) return "inactive";
  const lastActive = new Date(lastActiveAt).getTime();
  if (!Number.isFinite(lastActive)) return "inactive";
  return now.getTime() - lastActive < REFERRAL_RULES.inactiveAfterDays * 24 * 60 * 60 * 1000 ? "active" : "inactive";
}

export function referralActivationCountdown(activationAt: string, now = new Date()): string | null {
  const remaining = new Date(activationAt).getTime() - now.getTime();
  if (!Number.isFinite(remaining) || remaining <= 0) return null;
  const minutes = Math.ceil(remaining / 60_000);
  return `Active in ${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export function calculateAdRevenue(eligibleAdViews: number) {
  const views = Number.isFinite(eligibleAdViews) ? Math.max(0, Math.floor(eligibleAdViews)) : 0;
  const totalUsd = views / AD_REVENUE_RULES.eligibleViewsPerDollar;
  return {
    totalUsd,
    creatorUsd: totalUsd * (AD_REVENUE_RULES.creatorSharePercent / 100),
    adminUsd: totalUsd * (AD_REVENUE_RULES.adminSharePercent / 100),
  };
}

export function isEligibleAdView(watchSeconds: number, completed: boolean, verified: boolean, isSelfView: boolean): boolean {
  return verified && !isSelfView && (completed || watchSeconds >= AD_REVENUE_RULES.minimumWatchSeconds);
}

export type AdRevenueSample = { usd: number; at: string };

/** Calendar windows used by the Wallet analytics cards: today (UTC) and the week starting Monday. */
export function earningAnalyticsWindow(now: Date): { startOfDay: Date; startOfWeek: Date } {
  const startOfDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const daysSinceMonday = (now.getUTCDay() + 6) % 7;
  return { startOfDay, startOfWeek: new Date(startOfDay.getTime() - daysSinceMonday * 86_400_000) };
}

export function computeEarningAnalytics(revenue: AdRevenueSample[], totalEarnedCoins: number, now: Date) {
  const { startOfDay, startOfWeek } = earningAnalyticsWindow(now);
  const todayUsd = revenue.filter((r) => new Date(r.at).getTime() >= startOfDay.getTime()).reduce((sum, r) => sum + r.usd, 0);
  const weekUsd = revenue.filter((r) => new Date(r.at).getTime() >= startOfWeek.getTime()).reduce((sum, r) => sum + r.usd, 0);
  return {
    todayUsd,
    weekUsd,
    totalCoinsEarned: Number.isFinite(totalEarnedCoins) ? Math.max(0, Math.floor(totalEarnedCoins)) : 0,
  };
}

export const RATE_PRESETS = [0.0001, 0.0003, 0.0005, 0.001, 0.002] as const;

export function futureAdRevenue(creatorRate: number, override: number | null, views: number) {
  const rate = override ?? creatorRate;
  const count = Number.isFinite(views) ? Math.max(0, Math.floor(views)) : 0;
  const creatorUsd = Number.isFinite(rate) && rate >= 0 && rate <= 1 ? count * rate : 0;
  return { creatorUsd, adminUsd: creatorUsd, totalUsd: creatorUsd * 2 };
}
