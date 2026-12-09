import { z } from "zod";

export const UPLOAD_LIMITS = [1, 2, 3, 5, 10, 0] as const;
export type AdminPermission = "users" | "videos" | "withdraws" | "monetization";
export type AdminAccess = { mainAdmin: boolean; users: boolean; videos: boolean; withdraws: boolean; monetization: boolean };

export function canManage(access: AdminAccess, permission: AdminPermission | "settings") {
  return access.mainAdmin || (permission !== "settings" && access[permission]);
}

export function uploadUsage(used: number, limit = 2) {
  return { label: `Aaj ${used}/${limit === 0 ? "Unlimited" : limit}`, exhausted: limit !== 0 && used >= limit, message: "Aaj ki limit khatam ho gay" };
}

const httpsUrl = z.string().max(2000).refine(value => {
  if (!value) return true;
  try { return new URL(value).protocol === "https:"; } catch { return false; }
}, "Use an HTTPS image URL");

export const remoteConfigSchema = z.object({
  app_name: z.string().trim().min(1).max(60),
  logo_url: httpsUrl,
  announcement: z.string().max(1000),
  coins_per_1000_pkr: z.number().positive().max(1000000),
  minimum_withdraw_coins: z.number().int().min(0).max(2147483647),
  daily_upload_limit: z.number().refine(value => UPLOAD_LIMITS.some(limit => limit === value)),
});
export type RemoteConfig = z.infer<typeof remoteConfigSchema>;