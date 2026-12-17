import type { Tables } from "@/integrations/supabase/types";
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
  "delete-account",
  "post",
  "privacy",
  "reset-password",
  "rules",
  "terms",
  "wallet",
];
/** The website shows the full account, balances included. */
export const PROFILE_COLUMNS: string = "*";
export const PROFILE_LIVE: boolean = true;
export type SurfaceProfile = Tables<"profiles">;
export const SETTINGS_COLUMNS: string = "*";
export const SETTINGS_LIVE: boolean = true;
export type SurfaceSettings = Tables<"app_public_settings">;
