// OneSignal inside the Capacitor Android app (onesignal-cordova-plugin). No-op on the website.
export const ONESIGNAL_APP_ID = "fdf3780f-8ce8-4612-a201-a4baffbc6a58";
const ASKED_KEY = "sidoo.push.asked";

type OneSignalPlugin = {
  initialize: (id: string) => void;
  login: (externalId: string) => void;
  logout: () => void;
  Notifications: { requestPermission: (fallback?: boolean) => Promise<boolean> };
};
type NativeWindow = { Capacitor?: { isNativePlatform?: () => boolean }; plugins?: { OneSignal?: OneSignalPlugin } };

function isNative(): boolean {
  return typeof window !== "undefined" && (window as unknown as NativeWindow).Capacitor?.isNativePlatform?.() === true;
}

let initialized = false;
/** The plugin, started with the App ID on first use; null on the website or before the plugin has loaded. */
function started(): OneSignalPlugin | null {
  if (!isNative()) return null;
  const os = (window as unknown as NativeWindow).plugins?.OneSignal ?? null;
  if (os && !initialized) { os.initialize(ONESIGNAL_APP_ID); initialized = true; }
  return os;
}

// undefined until the app knows whether someone is signed in.
let wantedUser: string | null | undefined;
function applyUser() {
  try {
    const os = started();
    if (!os || wantedUser === undefined) return;
    if (wantedUser) os.login(wantedUser); else os.logout();
  } catch (e) {
    console.warn("Push setup failed", e);
  }
}

/** Starts OneSignal when the Android app opens. It never asks for permission by itself. */
export function initPush() {
  if (!isNative()) return;
  applyUser();
  // The plugin can load a moment after the page; start it as soon as the phone says it is ready.
  if (!initialized) document.addEventListener("deviceready", applyUser, { once: true });
}

/** Links this device to the signed-in user. Asking for permission is a separate, explained step. */
export function syncPushUser(userId: string | null) {
  wantedUser = userId;
  applyUser();
}

/** True on the Android app until the person has answered Sidoo's own explanation prompt. */
export function pushPermissionPending(): boolean {
  return isNative() && localStorage.getItem(ASKED_KEY) !== "1";
}

/** Records the answer; the system permission dialog only opens after the person taps Allow. */
export function answerPushPermission(allow: boolean) {
  localStorage.setItem(ASKED_KEY, "1");
  if (!allow) return;
  try { void started()?.Notifications.requestPermission(true)?.catch((e: unknown) => console.warn("Push permission failed", e)); }
  catch (e) { console.warn("Push permission failed", e); }
}
