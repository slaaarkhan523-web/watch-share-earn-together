// OneSignal inside the Capacitor Android app (onesignal-cordova-plugin). No-op on the website.
export const ONESIGNAL_APP_ID = "fdf3780f-8ce8-4612-a201-a4baffbc6a58";
const ASKED_KEY = "sidoo.push.asked";

type OneSignalPlugin = {
  initialize: (id: string) => void;
  login: (externalId: string) => void;
  logout: () => void;
  Notifications: { requestPermission: (fallback?: boolean) => Promise<boolean> };
};

function plugin(): OneSignalPlugin | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { Capacitor?: { isNativePlatform?: () => boolean }; plugins?: { OneSignal?: OneSignalPlugin } };
  if (!w.Capacitor?.isNativePlatform?.()) return null;
  return w.plugins?.OneSignal ?? null;
}

let initialized = false;
/** Links this device to the signed-in user. Asking for permission is a separate, explained step. */
export function syncPushUser(userId: string | null) {
  const os = plugin();
  if (!os) return;
  try {
    if (!initialized) { os.initialize(ONESIGNAL_APP_ID); initialized = true; }
    if (!userId) { os.logout(); return; }
    os.login(userId);
  } catch (e) {
    console.warn("Push setup failed", e);
  }
}

/** True on the Android app until the person has answered Sidoo's own explanation prompt. */
export function pushPermissionPending(): boolean {
  return Boolean(plugin()) && localStorage.getItem(ASKED_KEY) !== "1";
}

/** Records the answer; the system permission dialog only opens after the person taps Allow. */
export function answerPushPermission(allow: boolean) {
  localStorage.setItem(ASKED_KEY, "1");
  if (!allow) return;
  try { void plugin()?.Notifications.requestPermission(true); }
  catch (e) { console.warn("Push permission failed", e); }
}
