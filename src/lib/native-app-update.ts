import { Capacitor } from "@capacitor/core";

let startupCheck: Promise<boolean> | undefined;

export async function checkNativeAppUpdate(): Promise<boolean> {
  try {
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== "android") return false;
    startupCheck ??= (async () => {
      const { AppUpdate, AppUpdateAvailability } = await import("@capawesome/capacitor-app-update");
      const info = await AppUpdate.getAppUpdateInfo();
      if (info.updateAvailability !== AppUpdateAvailability.UPDATE_AVAILABLE) return false;
      if (info.immediateUpdateAllowed === true) {
        await AppUpdate.performImmediateUpdate();
      } else {
        return true;
      }
      return false;
    })();
    return await startupCheck;
  } catch {
    // A failed store check must not interrupt app startup.
    return false;
  }
}

export async function openNativeUpdateStore(): Promise<void> {
  const { AppUpdate } = await import("@capawesome/capacitor-app-update");
  await AppUpdate.openAppStore();
}