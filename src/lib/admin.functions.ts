import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { remoteConfigSchema } from "./admin-rules";

export const getAdminAccess = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { adminAccess } = await import("./admin.server");
  return adminAccess(context.supabase, context.userId);
});

export const getAdminDashboard = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { authorizeAdmin } = await import("./admin.server");
  await authorizeAdmin(context.supabase, context.userId);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [{ data, error }, { data: revenue, error: revenueError }] = await Promise.all([supabaseAdmin.rpc("admin_dashboard_totals"), supabaseAdmin.rpc("admin_revenue_totals")]);
  if (error || revenueError) throw new Error("Could not load dashboard");
  const totals = z.object({ users: z.number(), videos: z.number(), earnings: z.number(), withdraws: z.number() }).parse(data);
  return { ...totals, revenue: z.object({ total_usd: z.number(), platform_usd: z.number(), creator_usd: z.number(), ad_views: z.number() }).parse(revenue) };
});

export const listAdminRecords = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ section: z.enum(["users", "videos", "withdraws", "reports", "subadmins", "boosts"]), page: z.number().int().min(0).max(100000), search: z.string().max(100).default("") }))
  .handler(async ({ data, context }) => {
    const { authorizeAdmin } = await import("./admin.server");
    await authorizeAdmin(context.supabase, context.userId, data.section === "reports" ? "videos" : data.section === "subadmins" || data.section === "boosts" ? "settings" : data.section);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const from = data.page * 20;
    if (data.section === "users") {
      let query = supabaseAdmin.from("profiles").select("id, username, display_name, avatar_url, is_banned, earning_disabled, coins_balance, created_at", { count: "exact" });
      const term = data.search.replace(/[^\p{L}\p{N} _-]/gu, "").trim();
      if (term) query = query.or(`username.ilike.%${term}%,display_name.ilike.%${term}%`);
      const { data: users, count, error } = await query.order("created_at", { ascending: false }).range(from, from + 19);
      if (error) throw new Error("Could not load users");
      return { users: users ?? [], count: count ?? 0 };
    }
    if (data.section === "videos") {
      const { data: videos, count, error } = await supabaseAdmin.from("videos").select("id, title, thumbnail_url, video_url, is_removed, moderation_status, created_at, profiles(username)", { count: "exact" }).order("created_at", { ascending: false }).range(from, from + 19);
      if (error) throw new Error("Could not load videos");
      return { videos: videos ?? [], count: count ?? 0 };
    }
    if (data.section === "withdraws") {
      const { data: withdraws, count, error } = await supabaseAdmin.from("withdraw_requests").select("id, coins_amount, usd_amount, pkr_amount, method, account_number, account_title, status, rejection_reason, created_at, payout_source, payout_transaction_id, profiles!withdraw_requests_user_id_fkey(username)", { count: "exact" }).order("created_at", { ascending: false }).range(from, from + 19);
      if (error) throw new Error("Could not load withdrawals");
      return { withdraws: withdraws ?? [], count: count ?? 0 };
    }
    if (data.section === "reports") {
      const { data: reports, count, error } = await supabaseAdmin.from("video_reports").select("id, reason, created_at, video_id, profiles(username), videos(title, is_removed)", { count: "exact" }).eq("is_ignored", false).order("created_at", { ascending: false }).range(from, from + 19);
      if (error) throw new Error("Could not load reports");
      return { reports: reports ?? [], count: count ?? 0 };
    }
    if (data.section === "boosts") {
      const { data: boosts, count, error } = await supabaseAdmin.from("boosts").select("id, kind, hours, coins_spent, starts_at, expires_at, cancelled_at, videos(title), profiles(username)", { count: "exact" }).order("created_at", { ascending: false }).range(from, from + 19);
      if (error) throw new Error("Could not load boosts");
      return { boosts: boosts ?? [], count: count ?? 0 };
    }
    const { data: subadmins, count, error } = await supabaseAdmin.from("admin_permissions").select("user_id, manage_users, manage_videos, manage_withdraws, profiles(username, display_name)", { count: "exact" }).order("created_at", { ascending: false }).range(from, from + 19);
    if (error) throw new Error("Could not load sub-admins");
    return { subadmins: subadmins ?? [], count: count ?? 0 };
  });

export const adminRecordAction = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ action: z.enum(["block", "unblock", "delete-video", "approve-video", "ignore-report", "remove-subadmin", "cancel-boost"]), id: z.uuid() }))
  .handler(async ({ data, context }) => {
    const { authorizeAdmin } = await import("./admin.server");
    await authorizeAdmin(context.supabase, context.userId, data.action === "remove-subadmin" || data.action === "cancel-boost" ? "settings" : data.action === "block" || data.action === "unblock" ? "users" : "videos");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.action === "block" || data.action === "unblock") {
      const { data: isMain } = await supabaseAdmin.rpc("has_role", { _user_id: data.id, _role: "admin" });
      if (isMain || data.id === context.userId) throw new Error("Main administrators and your own account cannot be blocked");
      const { error, data: changed } = await supabaseAdmin.from("profiles").update({ is_banned: data.action === "block" }).eq("id", data.id).select("id").single();
      if (error || !changed) throw new Error("Could not update user");
    } else if (data.action === "ignore-report") {
      const { error } = await supabaseAdmin.from("video_reports").update({ is_ignored: true }).eq("id", data.id).select("id").single();
      if (error) throw new Error("Could not ignore report");
    } else if (data.action === "cancel-boost") {
      const { error } = await supabaseAdmin.from("boosts").update({ cancelled_at: new Date().toISOString() }).eq("id", data.id).is("cancelled_at", null).select("id").single();
      if (error) throw new Error("Could not cancel boost");
    } else if (data.action === "remove-subadmin") {
      const { error } = await supabaseAdmin.from("admin_permissions").delete().eq("user_id", data.id).select("user_id").single();
      if (error) throw new Error("Could not remove sub-admin");
    } else {
      const { error } = await supabaseAdmin.from("videos").update({ is_removed: data.action === "delete-video", moderation_status: data.action === "delete-video" ? "removed" : "approved" }).eq("id", data.id).select("id").single();
      if (error) throw new Error("Could not update video");
      if (data.action === "delete-video") {
        const { error: reportError } = await supabaseAdmin.from("video_reports").update({ is_ignored: true }).eq("video_id", data.id);
        if (reportError) throw new Error("Video removed; report resolution failed");
      }
    }
    return { ok: true };
  });

export const getRemoteConfig = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { authorizeAdmin } = await import("./admin.server");
  await authorizeAdmin(context.supabase, context.userId, "settings");
  const { data, error } = await context.supabase.from("app_settings").select("app_name, logo_url, announcement, daily_upload_limit").eq("id", 1).single();
  if (error) throw new Error("Could not load remote configuration");
  return data;
});

export const saveRemoteConfig = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(remoteConfigSchema).handler(async ({ data, context }) => {
  const { authorizeAdmin } = await import("./admin.server");
  await authorizeAdmin(context.supabase, context.userId, "settings");
  const { error } = await context.supabase.from("app_settings").update({ ...data, updated_at: new Date().toISOString() }).eq("id", 1).select("id").single();
  if (error) throw new Error("Could not save remote configuration");
  return { ok: true };
});

export const getEarningControls = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { authorizeAdmin } = await import("./admin.server");
  await authorizeAdmin(context.supabase, context.userId, "settings");
  const { data, error } = await context.supabase.from("app_settings").select("earning_enabled, earning_banner_text").eq("id", 1).single();
  if (error) throw new Error("Could not load earning controls");
  return data;
});

export const saveEarningControls = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ earning_enabled: z.boolean(), earning_banner_text: z.string().trim().min(1).max(120) }))
  .handler(async ({ data, context }) => {
    const { authorizeAdmin } = await import("./admin.server");
    await authorizeAdmin(context.supabase, context.userId, "settings");
    const { error } = await context.supabase.from("app_settings").update({ ...data, updated_at: new Date().toISOString() }).eq("id", 1).select("id").single();
    if (error) throw new Error("Could not save earning controls");
    return { ok: true };
  });

export const setUserEarning = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.uuid(), disabled: z.boolean() }))
  .handler(async ({ data, context }) => {
    const { authorizeAdmin } = await import("./admin.server");
    await authorizeAdmin(context.supabase, context.userId, "users");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("profiles").update({ earning_disabled: data.disabled }).eq("id", data.id).select("id").single();
    if (error) throw new Error("Could not update user earning");
    return { ok: true };
  });

export const reviewWithdrawal = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.uuid(), decision: z.enum(["approved", "rejected"]), reason: z.string().trim().max(300).default(""), transaction_id: z.string().trim().max(100).default("") }))
  .handler(async ({ data, context }) => {
    const { authorizeAdmin } = await import("./admin.server");
    const { withdrawalApprovalOutcome, payoutBlocker, PAYOUT_SOURCES } = await import("./admin-rules");
    const access = await authorizeAdmin(context.supabase, context.userId, "withdraws");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error: rowError } = await supabaseAdmin.from("withdraw_requests").select("status, pkr_amount").eq("id", data.id).single();
    if (rowError || !row) throw new Error("Withdrawal not found");
    if (!access.mainAdmin) {
      if (data.decision !== "approved" || withdrawalApprovalOutcome(access, row.status) !== "forward") throw new Error("Only the Main Admin can finish this withdrawal");
      const { error } = await supabaseAdmin.from("withdraw_requests").update({ status: "pending_main_approval", sub_admin_approved_by: context.userId }).eq("id", data.id).in("status", ["pending", "waiting_approval"]).select("id").single();
      if (error) throw new Error("Could not send for Main Admin approval");
      return { ok: true, forwarded: true };
    }
    if (withdrawalApprovalOutcome(access, row.status) !== "approve") throw new Error("This withdrawal cannot be reviewed");
    let source: { kind: string; balance_pkr: number } | null = null;
    if (data.decision === "approved") {
      if (!data.transaction_id) throw new Error("Enter the Transaction ID of the payout");
      const { data: src, error: srcError } = await supabaseAdmin.from("payout_sources").select("kind, balance_pkr").eq("is_selected", true).maybeSingle();
      if (srcError || !src) throw new Error("Select a payout source first. Withdrawal kept as waiting.");
      const blocker = payoutBlocker(Number(src.balance_pkr), Number(row.pkr_amount));
      if (blocker) throw new Error(blocker);
      source = { kind: src.kind, balance_pkr: Number(src.balance_pkr) };
    }
    if (row.status === "pending_main_approval") {
      const { error } = await supabaseAdmin.from("withdraw_requests").update({ status: "pending" }).eq("id", data.id).eq("status", "pending_main_approval");
      if (error) throw new Error("Could not review withdrawal");
    }
    const { error } = await context.supabase.rpc("review_cash_withdrawal", { p_id: data.id, p_decision: data.decision, p_reason: data.reason });
    if (error) {
      if (row.status === "pending_main_approval") await supabaseAdmin.from("withdraw_requests").update({ status: "pending_main_approval" }).eq("id", data.id).eq("status", "pending");
      throw new Error(error.message);
    }
    if (source) {
      await supabaseAdmin.from("withdraw_requests").update({ payout_source: PAYOUT_SOURCES[source.kind as keyof typeof PAYOUT_SOURCES], payout_transaction_id: data.transaction_id }).eq("id", data.id);
      await supabaseAdmin.from("payout_sources").update({ balance_pkr: Math.max(0, source.balance_pkr - Number(row.pkr_amount)) }).eq("kind", source.kind);
    }
    return { ok: true, forwarded: false };
  });

export const listTeam = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { authorizeAdmin } = await import("./admin.server");
  const { ADMIN_EMAIL } = await import("./admin-rules");
  const access = await authorizeAdmin(context.supabase, context.userId);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  let query = supabaseAdmin.from("admin_permissions").select("user_id, manage_users, manage_videos, manage_withdraws, created_at, profiles(username, display_name, avatar_url)").order("created_at", { ascending: true }).limit(100);
  if (!access.mainAdmin) query = query.eq("user_id", context.userId);
  const { data, error } = await query;
  if (error) throw new Error("Could not load team");
  const subadmins = await Promise.all((data ?? []).map(async row => {
    const { data: u } = await supabaseAdmin.auth.admin.getUserById(row.user_id);
    const self = row.user_id === context.userId;
    return { user_id: row.user_id, name: row.profiles?.display_name || row.profiles?.username || "Sub-Admin", avatar_url: row.profiles?.avatar_url ?? null, email: u.user?.email ?? "", self,
      permissions: access.mainAdmin || self ? { manage_users: row.manage_users, manage_videos: row.manage_videos, manage_withdraws: row.manage_withdraws } : null };
  }));
  return { mainAdmin: { name: "Main Admin", email: ADMIN_EMAIL, self: access.mainAdmin }, subadmins };
});

export const saveSubAdmin = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ email: z.email().max(255), manage_users: z.boolean(), manage_videos: z.boolean(), manage_withdraws: z.boolean() }).refine(d => d.manage_users || d.manage_videos || d.manage_withdraws, "Select at least one permission"))
  .handler(async ({ data, context }) => {
    const { authorizeAdmin } = await import("./admin.server");
    const { isAdminEmail } = await import("./admin-rules");
    await authorizeAdmin(context.supabase, context.userId, "settings");
    if (isAdminEmail(data.email)) throw new Error("This is the Main Admin account");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const email = data.email.trim().toLowerCase();
    let userId: string | null = null;
    for (let page = 1; page <= 20 && !userId; page++) {
      const { data: list, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw new Error("Could not look up user");
      userId = list.users.find(u => (u.email ?? "").toLowerCase() === email)?.id ?? null;
      if (list.users.length < 1000) break;
    }
    if (!userId) throw new Error("No Sidoo account uses this email");
    const { email: _e, ...perms } = data;
    const { error } = await supabaseAdmin.from("admin_permissions").upsert({ user_id: userId, ...perms, created_by: context.userId });
    if (error) throw new Error("Could not save sub-admin");
    return { ok: true };
  });

export const getPostLimits = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { authorizeAdmin } = await import("./admin.server");
  await authorizeAdmin(context.supabase, context.userId, "settings");
  const { data, error } = await context.supabase.from("post_limit_settings").select("text_limit,photo_limit,video_limit").eq("id", 1).single();
  if (error) throw new Error("Post limits could not load");
  return data;
});
export const savePostLimits = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ text_limit: z.number().int().min(0).max(100000), photo_limit: z.number().int().min(0).max(100000), video_limit: z.number().int().min(0).max(100000) }))
  .handler(async ({ data, context }) => {
    const { authorizeAdmin } = await import("./admin.server");
    await authorizeAdmin(context.supabase, context.userId, "settings");
    const { error } = await context.supabase.from("post_limit_settings").update(data).eq("id", 1).select("id").single();
    if (error) throw new Error("Post limits could not save");
    return { ok: true };
  });
