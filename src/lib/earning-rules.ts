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
  referralCoins: 150,
  checkinRewards: [50, 60, 80, 100, 120, 150, 200] as const,
} as const;

export const CREATOR_UNLOCK_REQUIREMENTS = {
  followers: 100,
  views: 1000,
  likes: 500,
  videos: 5,
  maxViolations30Days: 0,
} as const;

export const CREATOR_EARNING_RULES = {
  coinsPer1000Views: 100,
  creatorSharePercent: 60,
  appSharePercent: 40,
  perNewFollowerCoins: 5,
  per100LikesCoins: 50,
  perVideoUploadCoins: 20,
} as const;

export function coinsToPkr(coins: number, pkrPer1000Coins = 100): number {
  if (coins <= 0 || !Number.isFinite(coins)) return 0;
  return Number(((coins / 1000) * pkrPer1000Coins).toFixed(2));
}

export function getCheckinReward(nextStreakDay: number): number {
  const idx = Math.max(0, Math.min(6, (nextStreakDay - 1) % 7));
  return VIEWER_RULES.checkinRewards[idx] ?? 50;
}

export function calculateWatchReward(currentDailyWatchCoins: number, currentDailyVideosWatched: number) {
  const remaining = Math.max(0, VIEWER_RULES.dailyWatchCoinCap - currentDailyWatchCoins);
  if (remaining <= 0) {
    return { watchCoins: 0, bonusCoins: 0, totalCoins: 0, hitCap: true };
  }
  const watchCoins = Math.min(VIEWER_RULES.watchVideoCoins, remaining);
  const nextVideoCount = currentDailyVideosWatched + 1;
  const earnedBonus = nextVideoCount === 10 ? VIEWER_RULES.watch10DailyBonusCoins : 0;
  const bonusCoins = Math.min(earnedBonus, Math.max(0, remaining - watchCoins));
  return {
    watchCoins,
    bonusCoins,
    totalCoins: watchCoins + bonusCoins,
    hitCap: false,
  };
}

export function evaluateCreatorUnlock(stats: {
  followers: number;
  views: number;
  likes: number;
  videos: number;
  violations30Days: number;
}) {
  const items = [
    {
      key: "followers",
      label: "100 Followers",
      current: stats.followers,
      target: CREATOR_UNLOCK_REQUIREMENTS.followers,
      percent: Math.min(100, Math.round((stats.followers / CREATOR_UNLOCK_REQUIREMENTS.followers) * 100)),
      met: stats.followers >= CREATOR_UNLOCK_REQUIREMENTS.followers,
    },
    {
      key: "views",
      label: "1,000 Total Views",
      current: stats.views,
      target: CREATOR_UNLOCK_REQUIREMENTS.views,
      percent: Math.min(100, Math.round((stats.views / CREATOR_UNLOCK_REQUIREMENTS.views) * 100)),
      met: stats.views >= CREATOR_UNLOCK_REQUIREMENTS.views,
    },
    {
      key: "likes",
      label: "500 Total Likes",
      current: stats.likes,
      target: CREATOR_UNLOCK_REQUIREMENTS.likes,
      percent: Math.min(100, Math.round((stats.likes / CREATOR_UNLOCK_REQUIREMENTS.likes) * 100)),
      met: stats.likes >= CREATOR_UNLOCK_REQUIREMENTS.likes,
    },
    {
      key: "videos",
      label: "5 Original Videos Uploaded",
      current: stats.videos,
      target: CREATOR_UNLOCK_REQUIREMENTS.videos,
      percent: Math.min(100, Math.round((stats.videos / CREATOR_UNLOCK_REQUIREMENTS.videos) * 100)),
      met: stats.videos >= CREATOR_UNLOCK_REQUIREMENTS.videos,
    },
    {
      key: "violations",
      label: "No Community Violation (30 Days)",
      current: stats.violations30Days,
      target: 0,
      percent: stats.violations30Days === 0 ? 100 : 0,
      met: stats.violations30Days === 0,
    },
  ];
  return {
    items,
    allMet: items.every((i) => i.met),
  };
}

export function estimateCreatorEarnings(views: number, pkrPer1000Coins = 100) {
  const coins = Math.floor((views / 1000) * CREATOR_EARNING_RULES.coinsPer1000Views);
  const pkr = coinsToPkr(coins, pkrPer1000Coins);
  return { coins, pkr };
}