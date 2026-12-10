import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { canManage, isAnyAdmin, type AdminAccess, type AdminPermission } from "./admin-rules";

export async function adminAccess(client: SupabaseClient<Database>, userId: string): Promise<AdminAccess> {
  const [{ data: mainAdmin, error: roleError }, { data: permissions, error: permissionError }, { data: profile }] = await Promise.all([
    client.rpc("has_role", { _user_id: userId, _role: "admin" }),
    client.from("admin_permissions").select("manage_users, manage_videos, manage_withdraws").eq("user_id", userId).maybeSingle(),
    client.from("profiles").select("is_banned").eq("id", userId).maybeSingle(),
  ]);
  if (roleError || permissionError || profile?.is_banned) throw new Error("Admin access unavailable");
  const main = mainAdmin === true;
  return { mainAdmin: main, users: main || permissions?.manage_users === true, videos: main || permissions?.manage_videos === true, withdraws: main || permissions?.manage_withdraws === true };
}

export async function authorizeAdmin(client: SupabaseClient<Database>, userId: string, permission?: AdminPermission | "settings") {
  const access = await adminAccess(client, userId);
  if (!isAnyAdmin(access) || (permission && !canManage(access, permission))) throw new Error("Admin access required");
  return access;
}