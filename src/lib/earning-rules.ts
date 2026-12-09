export const VIEWER_RULES = {
  watchVideoCoins: 5,
  watch10DailyBonusCoins: 20,
  dailyWatchCoinCap: 500,
  likeVideoCoins: 2,
  dailyLikeCap: 20,
  commentVideoCoins: 3,
  dailyCommentCap: 10,
  shareVideoCoins: 10,
  rewardedAdCoins: 5,
  dailyRewardedAdCap: 5,
  referralCoins: 500,
  checkinRewards: [50, 60, 80, 100, 120, 150, 200] as const,
} as const;

export const EARNING_UNLOCK_REQUIREMENTS = {
  followers: 500,
  likes: 2000,
  views: 10000,
  activeReferrals: 5,
} as const;

export const REFERRAL_RULES = {
  requiredVideos: 3,
  inactiveAfterDays: 15,
  firstActivationCoins: 500,
} as const;

export const AD_REVENUE_RULES = {
  eligibleViewsPerDollar: 1000,
  creatorSharePercent: 50,
  adminSharePercent: 50,
  minimumWatchSeconds: 10,
} as const;

export const MIN_WITHDRAW_USD = 2;
export const PKR_PER_USD = 275;

export const CREATOR_COIN_RULES = {
  perVideoUploadCoins: 20,
} as const;

export type EarningStats = {
  followers: number;
  likes: number;
  views: number;
  activeReferrals: number;
};

export function coinsToPkr(coins: number, pkrPer1000Coins = 100): number {
  if (coins <= 0 || !Number.isFinite(coins)) return 0;
  return Number(((coins / 1000) * pkrPer1000Coins).toFixed(2));
}

export function usdToPkr(usd: number): number {
  if (!Number.isFinite(usd) || usd <= 0) return 0;
  return Number((usd * PKR_PER_USD).toFixed(2));
}

export function getCheckinReward(nextStreakDay: number): number {
  const idx = Math.max(0, Math.min(6, (nextStreakDay - 1) % 7));
  return VIEWER_RULES.checkinRewards[idx] ?? 50;
}

export function calculateWatchReward(currentDailyWatchCoins: number, currentDailyVideosWatched: number) {
  const remaining = Math.max(0, VIEWER_RULES.dailyWatchCoinCap - currentDailyWatchCoins);
  if (remaining <= 0) return { watchCoins: 0, bonusCoins: 0, totalCoins: 0, hitCap: true };
  const watchCoins = Math.min(VIEWER_RULES.watchVideoCoins, remaining);
  const nextVideoCount = currentDailyVideosWatched + 1;
  const earnedBonus = nextVideoCount === 10 ? VIEWER_RULES.watch10DailyBonusCoins : 0;
  const bonusCoins = Math.min(earnedBonus, Math.max(0, remaining - watchCoins));
  return { watchCoins, bonusCoins, totalCoins: watchCoins + bonusCoins, hitCap: false };
}

export function evaluateEarningUnlock(stats: EarningStats) {
  const definitions = [
    { key: "followers", label: "Followers", current: stats.followers, target: EARNING_UNLOCK_REQUIREMENTS.followers },
    { key: "likes", label: "Likes", current: stats.likes, target: EARNING_UNLOCK_REQUIREMENTS.likes },
    { key: "views", label: "Views", current: stats.views, target: EARNING_UNLOCK_REQUIREMENTS.views },
    { key: "activeReferrals", label: "Referrals", current: stats.activeReferrals, target: EARNING_UNLOCK_REQUIREMENTS.activeReferrals },
  ] as const;
  const items = definitions.map((item) => ({
    ...item,
    current: Math.max(0, item.current),
    percent: Math.min(100, Math.round((Math.max(0, item.current) / item.target) * 100)),
    met: item.current >= item.target,
  }));
  return { items, allMet: items.every((item) => item.met) };
}

export function referralStatus(activatedAt: string | null, lastActiveAt: string, now = new Date()): "active" | "inactive" {
  if (!activatedAt) return "inactive";
  const lastActive = new Date(lastActiveAt).getTime();
  if (!Number.isFinite(lastActive)) return "inactive";
  // A referral stays active for the full activity period; it only lapses once that period has passed.
  return now.getTime() - lastActive <= REFERRAL_RULES.inactiveAfterDays * 24 * 60 * 60 * 1000 ? "active" : "inactive";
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
