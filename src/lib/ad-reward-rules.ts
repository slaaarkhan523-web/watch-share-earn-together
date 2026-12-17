// Website and server only: the Coins credit for a verified ad. Never imported by the Android app.
export const AD_REWARD = { coins: 50, dailyAds: 10, dailyCoins: 500 } as const;
export function rewardedCoins(
  completed: boolean,
  verified: boolean,
  adsToday: number,
  isVip: boolean,
  enabled: boolean,
): number {
  return completed &&
    verified &&
    enabled &&
    !isVip &&
    Number.isInteger(adsToday) &&
    adsToday >= 0 &&
    adsToday < AD_REWARD.dailyAds
    ? AD_REWARD.coins
    : 0;
}
