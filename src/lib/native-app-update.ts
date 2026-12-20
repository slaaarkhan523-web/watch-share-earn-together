import { Capacitor } from "@capacitor/core";

let startupCheck: Promise<void> | undefined;

export async function checkNativeAppUpdate(): Promise<void> {
  try {
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== "android") return;
    startupCheck ??= (async () => {
      const { AppUpdate, AppUpdateAvailability } = await import("@capawesome/capacitor-app-update");
      const info = await AppUpdate.getAppUpdateInfo();
      if (info.updateAvailability !== AppUpdateAvailability.UPDATE_AVAILABLE) return;
      if (info.immediateUpdateAllowed === true) {
        await AppUpdate.performImmediateUpdate();
      } else {
        await AppUpdate.openAppStore();
      }
    })();
    await startupCheck;
  } catch {
    // A failed store check must not interrupt app startup.
  }
}