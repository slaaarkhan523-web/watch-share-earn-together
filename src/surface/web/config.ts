export const SURFACE = "web" as const;
export const SITE = {
  title: "Sidoo Creator Earnings",
  description: "Track your Sidoo creator earnings, use your Coins, read the earning rules and request withdrawals.",
} as const;
/** Where the back arrow on the Privacy and Terms pages goes. */
export const LEGAL_BACK = "/" as const;
/** First path segments this product serves; anything else is a 404. */
export const ROUTE_SEGMENTS: readonly string[] = [
  "",
  "admin",
  "coins",
  "post",
  "privacy",
  "reset-password",
  "rules",
  "terms",
  "wallet",
];
