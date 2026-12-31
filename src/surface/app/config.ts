import type { Tables } from "@/integrations/supabase/types";
export const SURFACE = "app" as const;
export const SITE = {
  title: "Sidoo — Short Video App",
  description: "Post short videos, like, comment, follow creators and chat with friends on Sidoo.",
} as const;
/** Where the back arrow on the Privacy and Terms screens goes. */
export const LEGAL_BACK = "/settings" as const;
/** First path segments this product serves; anything else is a 404. */
export const ROUTE_SEGMENTS: readonly string[] = [
  "",
  "chats",
  "help",
  "notifications",
  "privacy",
  "profile",
  "search",
  "settings",
  "terms",
  "upload",
  "user",
  "video",
];
/** The only account fields this product ever downloads. */
export const PROFILE_FIELDS = ["id", "username", "display_name", "avatar_url", "bio", "language", "followers_count", "following_count", "total_likes", "is_verified", "is_banned", "age_confirmed_at"] as const;
export const PROFILE_COLUMNS: string = PROFILE_FIELDS.join(",");
/** Live row updates carry the whole account row, so this product reloads its own fields instead. */
export const PROFILE_LIVE: boolean = false;
export type SurfaceProfile = Pick<Tables<"profiles">, (typeof PROFILE_FIELDS)[number]>;
/** The only shared settings this product ever downloads: ads, name, logo, announcement and upload limit. */
export const SETTINGS_FIELDS = ["id", "ads_enabled", "banner_enabled", "interstitial_enabled", "native_enabled", "app_open_enabled", "admob_banner_id", "admob_interstitial_id", "admob_native_id", "admob_app_open_id", "video_ad_interval", "chat_ad_interval", "custom_banner_enabled", "custom_banner_photo", "custom_banner_link", "app_name", "logo_url", "announcement", "daily_upload_limit"] as const;
export const SETTINGS_COLUMNS: string = SETTINGS_FIELDS.join(",");
/** Live row updates carry the whole settings row, so this product reloads its own fields instead. */
export const SETTINGS_LIVE: boolean = false;
export type SurfaceSettings = Pick<Tables<"app_public_settings">, (typeof SETTINGS_FIELDS)[number]>;
