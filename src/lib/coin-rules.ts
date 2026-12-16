// Coins are an in-app balance only. Cash rules live in earning-rules.ts (website only).
export const VIEWER_RULES = {
  rewardedAdCoins: 50,
  dailyRewardedAdCap: 10,
  checkinRewards: [50, 100, 150, 200, 300, 400, 500] as const,
} as const;

export function getCheckinReward(nextStreakDay: number): number {
  const idx = Math.max(0, Math.min(6, Math.floor(nextStreakDay) - 1));
  return VIEWER_RULES.checkinRewards[idx] ?? 50;
}
