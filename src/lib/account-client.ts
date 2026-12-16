import { supabase } from "@/integrations/supabase/client";

// The packaged Android app has no server of its own; account deletion runs on Sidoo's hosted backend.
const ACCOUNT_API_ORIGIN = import.meta.env.DEV ? "" : "https://sidoo.app";

export async function deleteMyAccount(): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Sign in to delete your account.");
  const response = await fetch(`${ACCOUNT_API_ORIGIN}/api/public/delete-account`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (response.ok) return;
  const body: unknown = await response.json().catch(() => null);
  const message = body != null && typeof body === "object" && "error" in body && typeof body.error === "string" ? body.error : "";
  throw new Error(message || "Could not delete your account. Please try again.");
}
