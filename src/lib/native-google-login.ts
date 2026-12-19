import { supabase } from "@/integrations/supabase/client";

/** Address Google sign-in returns to inside the Android app (see AndroidManifest.xml). */
export const NATIVE_AUTH_CALLBACK = "com.sidoostudio.app://auth/callback";
const STORAGE_KEY = "sidoo-native-google";

/** True only inside the Capacitor Android app, never in a browser. */
export function isNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  const capacitor = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return capacitor?.isNativePlatform?.() === true;
}

export type NativeAuthCallback = { code: string } | { error: string };

/** Reads the sign-in result out of a link that opened the app; null for any other link. */
export function readNativeAuthCallback(url: string): NativeAuthCallback | null {
  if (!url.startsWith(NATIVE_AUTH_CALLBACK)) return null;
  const params = new URLSearchParams(url.slice(NATIVE_AUTH_CALLBACK.length).replace(/^[/?#]+/, "").replace("#", "&"));
  const code = params.get("code");
  if (code) return { code };
  return { error: params.get("error_description") ?? params.get("error") ?? "Google sign-in did not finish." };
}

// The app's one session lives in the main client. This helper only starts the code flow and
// trades the returned code for tokens, which are then handed to the main client.
let codeFlow: Promise<import("@supabase/supabase-js").SupabaseClient> | null = null;
function codeFlowClient() {
  codeFlow ??= import("@supabase/supabase-js").then(({ createClient }) => {
    const url = import.meta.env["VITE_SUPABASE_URL"] as string;
    const key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string;
    return createClient(url, key, {
      global: {
        fetch: (input, init) => {
          const headers = new Headers(init?.headers);
          if (headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
          headers.set("apikey", key);
          return fetch(input, { ...init, headers });
        },
      },
      auth: { flowType: "pkce", storageKey: STORAGE_KEY, persistSession: true, autoRefreshToken: false, detectSessionInUrl: false },
    });
  });
  return codeFlow;
}

/** Opens Google's account chooser in the phone's browser; the result comes back through the callback link. */
export async function startNativeGoogleLogin(): Promise<void> {
  const client = await codeFlowClient();
  const { data, error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: NATIVE_AUTH_CALLBACK, skipBrowserRedirect: true, queryParams: { prompt: "select_account" } },
  });
  if (error) throw error;
  if (!data.url) throw new Error("Google sign-in could not start.");
  const { Browser } = await import("@capacitor/browser");
  await Browser.open({ url: data.url });
}

const handled = new Set<string>();
/** Finishes sign-in from a callback link. Returns false when the link is not a sign-in callback. */
export async function completeNativeLogin(url: string): Promise<boolean> {
  const result = readNativeAuthCallback(url);
  if (!result) return false;
  if (handled.has(url)) return true;
  handled.add(url);
  try {
    if ("error" in result) throw new Error(result.error);
    const client = await codeFlowClient();
    const { data, error } = await client.auth.exchangeCodeForSession(result.code);
    if (error) throw error;
    if (!data.session) throw new Error("Google sign-in did not finish.");
    const { access_token, refresh_token } = data.session;
    const { error: sessionError } = await supabase.auth.setSession({ access_token, refresh_token });
    if (sessionError) throw sessionError;
  } finally {
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* storage unavailable */ }
    try { const { Browser } = await import("@capacitor/browser"); await Browser.close(); } catch { /* already closed */ }
  }
  return true;
}

let registered = false;
/** Listens once, from app start, for the sign-in callback link (also when the link launched the app). */
export function registerNativeAuthCallback(onDone: (error: Error | null) => void): void {
  if (registered || !isNativeApp()) return;
  registered = true;
  const finish = (url: string | undefined) => {
    if (!url) return;
    completeNativeLogin(url).then(
      (matched) => { if (matched) onDone(null); },
      (error: unknown) => onDone(error instanceof Error ? error : new Error("Google sign-in failed.")),
    );
  };
  import("@capacitor/app")
    .then(async ({ App }) => {
      await App.addListener("appUrlOpen", (event) => finish(event.url));
      finish((await App.getLaunchUrl())?.url);
    })
    .catch((error: unknown) => console.warn("Sign-in callback link is unavailable", error));
}
