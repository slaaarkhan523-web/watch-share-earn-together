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
export function syncPushUser(userId: string | null) {
  const os = plugin();
  if (!os) return;
  try {
    if (!initialized) { os.initialize(ONESIGNAL_APP_ID); initialized = true; }
    if (!userId) { os.logout(); return; }
    os.login(userId);
    if (localStorage.getItem(ASKED_KEY) !== "1") {
      localStorage.setItem(ASKED_KEY, "1");
      void os.Notifications.requestPermission(true);
    }
  } catch (e) {
    console.warn("Push setup failed", e);
  }
}
