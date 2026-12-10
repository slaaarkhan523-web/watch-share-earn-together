import { z } from "zod";

export const ADMIN_EMAIL = "salssla0119@gmail.com";
export function isAdminEmail(email: string | null | undefined) { return (email ?? "").trim().toLowerCase() === ADMIN_EMAIL; }

export const UPLOAD_LIMITS = [1, 2, 3, 5, 10, 0] as const;
export type AdminPermission = "users" | "videos" | "withdraws";
export type AdminAccess = { mainAdmin: boolean; users: boolean; videos: boolean; withdraws: boolean };

export function canManage(access: AdminAccess, permission: AdminPermission | "settings") {
  return access.mainAdmin || (permission !== "settings" && access[permission]);
}

export function isAnyAdmin(access: AdminAccess) { return access.mainAdmin || access.users || access.videos || access.withdraws; }

/** Sub-admin approval never completes a withdrawal; it waits for the main admin. */
export function withdrawalApprovalOutcome(access: AdminAccess, status: string): "approve" | "forward" | "denied" {
  if (access.mainAdmin) return ["pending", "waiting_approval", "pending_main_approval"].includes(status) ? "approve" : "denied";
  if (access.withdraws) return ["pending", "waiting_approval"].includes(status) ? "forward" : "denied";
  return "denied";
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
  daily_upload_limit: z.number().refine(value => UPLOAD_LIMITS.some(limit => limit === value)),
});
export type RemoteConfig = z.infer<typeof remoteConfigSchema>;
export const PAYOUT_SOURCES = { bank: "Bank Account (Sidoo Business Account)", easypaisa: "Easypaisa (Business Account)", jazzcash: "JazzCash (Business Account)" } as const;
export type PayoutKind = keyof typeof PAYOUT_SOURCES;
/** Approval is allowed only when the selected source can cover the payout. */
export function payoutBlocker(balancePkr: number, amountPkr: number): string | null {
  return balancePkr < amountPkr ? `Low balance in payout source (Rs. ${balancePkr.toLocaleString()} available). Withdrawal kept as waiting.` : null;
}
