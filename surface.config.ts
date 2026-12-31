// One codebase, two products. "app" is the Android (Capacitor) bundle: social features
// only. "web" is the hosted website: earning dashboard, earning rules, Coins and admin.
export type Surface = "app" | "web";

/** Entries of src/routes that both products ship. */
export const SHARED_ROUTE_FILES = ["__root.tsx", "index.tsx", "privacy.tsx", "terms.tsx"] as const;
/** Entries of src/routes that only the Android app ships. */
export const APP_ROUTE_FILES = [
  "chats.tsx",
  "help.tsx",
  "notifications.tsx",
  "profile.tsx",
  "search.tsx",
  "settings.tsx",
  "upload.tsx",
  "user.$userId.tsx",
  "video.$videoId.tsx",
] as const;
/** Entries of src/routes that only the website ships (server endpoints included). */
export const WEB_ROUTE_FILES = [
  "admin.tsx",
  "admin_.login.tsx",
  "api",
  "coins.tsx",
  "delete-account.tsx",
  "post",
  "reset-password.tsx",
  "rules.tsx",
  "wallet.tsx",
] as const;

/** Lovable hosting builds the website; a build on the owner's computer packages the Android app. */
export function resolveSurface(env: Record<string, string | undefined>): Surface {
  const explicit = env["SIDOO_TARGET"];
  if (explicit === "app" || explicit === "web") return explicit;
  return env["LOVABLE_SANDBOX"] === "1" || Boolean(env["DEV_SERVER__PROJECT_PATH"]) ? "web" : "app";
}

/** Route files of the other product never enter a production bundle. */
export function routeIgnorePattern(surface: Surface): string {
  const excluded: readonly string[] = surface === "app" ? WEB_ROUTE_FILES : APP_ROUTE_FILES;
  return `^(${excluded.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})$`;
}
