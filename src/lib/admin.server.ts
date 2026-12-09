import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { canManage, type AdminAccess, type AdminPermission } from "./admin-rules";

export async function adminAccess(client: SupabaseClient<Database>, userId: string): Promise<AdminAccess> {
  const [{ data: mainAdmin, error: roleError }, { data: permissions, error: permissionError }, { data: profile }] = await Promise.all([
    client.rpc("has_role", { _user_id: userId, _role: "admin" }),
    client.from("admin_permissions").select("manage_users, manage_videos, manage_withdraws, manage_monetization").eq("user_id", userId).maybeSingle(),
    client.from("profiles").select("is_banned").eq("id", userId).maybeSingle(),
  ]);
  if (roleError || permissionError || profile?.is_banned) throw new Error("Admin access unavailable");
  return {
    mainAdmin: mainAdmin === true,
    users: permissions?.manage_users === true,
    videos: permissions?.manage_videos === true,
    withdraws: permissions?.manage_withdraws === true,
    monetization: permissions?.manage_monetization === true,
  };
}

export async function authorizeAdmin(client: SupabaseClient<Database>, userId: string, permission?: AdminPermission | "settings") {
  const access = await adminAccess(client, userId);
  if (permission ? !canManage(access, permission) : !access.mainAdmin && !access.users && !access.videos && !access.withdraws && !access.monetization) throw new Error("Admin access required");
  return access;
}