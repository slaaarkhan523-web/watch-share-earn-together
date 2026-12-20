import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  isNativePlatform: vi.fn(),
  getPlatform: vi.fn(),
  getAppUpdateInfo: vi.fn(),
  performImmediateUpdate: vi.fn(),
  openAppStore: vi.fn(),
}));

vi.mock("@capacitor/core", () => ({ Capacitor: mocks }));
vi.mock("@capawesome/capacitor-app-update", () => ({
  AppUpdate: mocks,
  AppUpdateAvailability: { UPDATE_AVAILABLE: 2 },
}));

beforeEach(() => {
  vi.resetModules();
  vi.resetAllMocks();
  mocks.isNativePlatform.mockReturnValue(true);
  mocks.getPlatform.mockReturnValue("android");
  mocks.getAppUpdateInfo.mockResolvedValue({ updateAvailability: 2, immediateUpdateAllowed: true });
  mocks.performImmediateUpdate.mockResolvedValue({ code: 0 });
  mocks.openAppStore.mockResolvedValue(undefined);
});

describe("Android startup update", () => {
  it("performs an immediate update when available and allowed", async () => {
    const { checkNativeAppUpdate } = await import("@/lib/native-app-update");
    await checkNativeAppUpdate();
    expect(mocks.getAppUpdateInfo).toHaveBeenCalledTimes(1);
    expect(mocks.performImmediateUpdate).toHaveBeenCalledTimes(1);
    expect(mocks.openAppStore).not.toHaveBeenCalled();
  });

  it("requires a blocking screen without opening the store automatically when immediate update is not allowed", async () => {
    mocks.getAppUpdateInfo.mockResolvedValue({ updateAvailability: 2, immediateUpdateAllowed: false });
    const { checkNativeAppUpdate } = await import("@/lib/native-app-update");
    expect(await checkNativeAppUpdate()).toBe(true);
    expect(mocks.openAppStore).not.toHaveBeenCalled();
    expect(mocks.performImmediateUpdate).not.toHaveBeenCalled();
  });

  it("does nothing when no update is available", async () => {
    mocks.getAppUpdateInfo.mockResolvedValue({ updateAvailability: 1, immediateUpdateAllowed: true });
    const { checkNativeAppUpdate } = await import("@/lib/native-app-update");
    await checkNativeAppUpdate();
    expect(mocks.performImmediateUpdate).not.toHaveBeenCalled();
    expect(mocks.openAppStore).not.toHaveBeenCalled();
  });

  it.each(["web", "ios"])("never checks on %s", async (platform) => {
    mocks.getPlatform.mockReturnValue(platform);
    mocks.isNativePlatform.mockReturnValue(platform !== "web");
    const { checkNativeAppUpdate } = await import("@/lib/native-app-update");
    await checkNativeAppUpdate();
    expect(mocks.getAppUpdateInfo).not.toHaveBeenCalled();
    expect(mocks.performImmediateUpdate).not.toHaveBeenCalled();
    expect(mocks.openAppStore).not.toHaveBeenCalled();
  });

  it.each(["getAppUpdateInfo", "performImmediateUpdate"] as const)("safely handles %s failure", async (method) => {
    mocks[method].mockRejectedValue(new Error("Store unavailable"));
    const { checkNativeAppUpdate } = await import("@/lib/native-app-update");
    await expect(checkNativeAppUpdate()).resolves.toBe(false);
  });

  it("opens the Play Store on request from the update button", async () => {
    const { openNativeUpdateStore } = await import("@/lib/native-app-update");
    await openNativeUpdateStore();
    expect(mocks.openAppStore).toHaveBeenCalledTimes(1);
  });

  it("checks only once when startup is invoked more than once", async () => {
    const { checkNativeAppUpdate } = await import("@/lib/native-app-update");
    await Promise.all([checkNativeAppUpdate(), checkNativeAppUpdate()]);
    expect(mocks.getAppUpdateInfo).toHaveBeenCalledTimes(1);
    expect(mocks.performImmediateUpdate).toHaveBeenCalledTimes(1);
  });
});