import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { computeEarningAnalytics, earningAnalyticsWindow, evaluateEarningUnlock } from "./earning-rules";

const overviewSchema = z.object({
  stats: z.object({ followers: z.number(), likes: z.number(), views: z.number(), activeReferrals: z.number() }),
  cashBalanceUsd: z.number(),
  totalAdEarningsUsd: z.number(),
  pendingUsd: z.number(),
  totalAdViews: z.number(),
  earningEnabled: z.boolean(),
  userEarningEnabled: z.boolean(),
  bannerText: z.string(),
  referrals: z.array(z.object({
    id: z.string(),
    name: z.string(),
    joinedAt: z.string(),
    activationAt: z.string(),
    lastActiveAt: z.string(),
    watchedVideos: z.number(),
    status: z.enum(["active", "inactive"]),
  })),
});

export const getEarningOverview = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.rpc("get_earning_overview");
  if (error) throw new Error("Could not load earning progress");
  const overview = overviewSchema.parse(data);
  const { data: req } = await context.supabase.from("earning_requirements").select("min_followers, min_likes, min_views, min_referrals").eq("id", 1).maybeSingle();
  const unlock = evaluateEarningUnlock(overview.stats, req ? { followers: req.min_followers, likes: req.min_likes, views: req.min_views, activeReferrals: req.min_referrals } : undefined);
  const earningActive = overview.earningEnabled && overview.userEarningEnabled;
  const withdrawEnabled = earningActive && unlock.allMet;
  return {
    ...overview,
    fetchedAt: new Date().toISOString(),
    unlock,
    unlocked: unlock.allMet,
    displayCashUsd: withdrawEnabled ? overview.cashBalanceUsd : 0,
    availableCashUsd: withdrawEnabled ? Math.max(0, overview.cashBalanceUsd - overview.pendingUsd) : 0,
    withdrawEnabled,
  };
});

export const syncReferralActivity = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ referralCode: z.string().trim().max(32), deviceId: z.string().trim().min(16).max(128) }))
  .handler(async ({ data, context }) => {
    let claimStatus = "not_provided";
    if (data.referralCode) {
      const { data: status, error } = await context.supabase.rpc("claim_referral", { p_code: data.referralCode, p_device_id: data.deviceId });
      if (!error) claimStatus = status;
    }
    const { error } = await context.supabase.rpc("touch_user_activity", { p_device_id: data.deviceId });
    if (error) throw new Error("Could not update referral activity");
    return { claimStatus };
  });

export const recordReferralVideoWatch = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ videoId: z.uuid() }))
  .handler(async ({ data, context }) => {
    const { data: watched, error } = await context.supabase.rpc("record_referral_video_watch", { p_video_id: data.videoId });
    if (error) throw new Error("Could not update referral video progress");
    return { watchedVideos: watched };
  });

export const requestCashWithdrawal = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({
    usdAmount: z.number().positive().max(1000000),
    method: z.enum(["JazzCash", "Easypaisa", "Bank Transfer"]),
    accountNumber: z.string().trim().min(3).max(80),
    accountTitle: z.string().trim().min(2).max(120),
  }))
  .handler(async ({ data, context }) => {
    const { data: id, error } = await context.supabase.rpc("request_cash_withdrawal", {
      p_usd_amount: data.usdAmount,
      p_method: data.method,
      p_account_number: data.accountNumber,
      p_account_title: data.accountTitle,
    });
    if (error) throw new Error(error.message);
    return { id };
  });

export const getEarningAnalytics = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const now = new Date();
  const { startOfWeek } = earningAnalyticsWindow(now);
  const { data: revenue, error: revenueError } = await context.supabase
    .from("ad_revenue_events")
    .select("creator_revenue_usd, created_at")
    .eq("creator_id", context.userId)
    .gte("created_at", startOfWeek.toISOString());
  if (revenueError) throw new Error("Could not load earning analytics");
  const { data: profile, error: profileError } = await context.supabase
    .from("profiles")
    .select("total_earned_coins")
    .eq("id", context.userId)
    .maybeSingle();
  if (profileError) throw new Error("Could not load coin analytics");
  return computeEarningAnalytics(
    (revenue ?? []).map((r) => ({ usd: Number(r.creator_revenue_usd ?? 0), at: r.created_at })),
    profile?.total_earned_coins ?? 0,
    now,
  );
});
