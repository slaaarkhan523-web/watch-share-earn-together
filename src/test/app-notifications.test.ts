import { afterEach, describe, expect, it, vi } from "vitest";
import { isAppNotification } from "@/lib/notification-list";
import { answerPushPermission, pushPermissionPending } from "@/lib/onesignal-native";

describe("App notifications", () => {
  it("shows social alerts and team announcements, never withdrawal updates", () => {
    for (const type of ["like", "comment", "follow", "message", "broadcast"]) expect(isAppNotification(type), type).toBe(true);
    for (const type of ["withdraw", "earning", "payout", ""]) expect(isAppNotification(type), type).toBe(false);
  });
});

describe("Notification permission", () => {
  type NativeWindow = { Capacitor?: unknown; plugins?: unknown };
  afterEach(() => {
    delete (window as NativeWindow).Capacitor;
    delete (window as NativeWindow).plugins;
    localStorage.clear();
  });
  const installNative = () => {
    const requestPermission = vi.fn().mockResolvedValue(true);
    (window as NativeWindow).Capacitor = { isNativePlatform: () => true };
    (window as NativeWindow).plugins = { OneSignal: { initialize: vi.fn(), login: vi.fn(), logout: vi.fn(), Notifications: { requestPermission } } };
    return requestPermission;
  };

  it("starts with the app on Android without asking for permission, and never on the website", async () => {
    vi.resetModules();
    const fresh = await import("@/lib/onesignal-native");
    const initialize = vi.fn();
    const login = vi.fn();
    const requestPermission = vi.fn().mockResolvedValue(true);
    (window as NativeWindow).plugins = { OneSignal: { initialize, login, logout: vi.fn(), Notifications: { requestPermission } } };
    fresh.initPush();
    expect(initialize).not.toHaveBeenCalled();
    (window as NativeWindow).Capacitor = { isNativePlatform: () => true };
    fresh.initPush();
    fresh.initPush();
    expect(initialize).toHaveBeenCalledTimes(1);
    expect(initialize).toHaveBeenCalledWith("fdf3780f-8ce8-4612-a201-a4baffbc6a58");
    fresh.syncPushUser("user-1");
    expect(login).toHaveBeenCalledWith("user-1");
    expect(requestPermission).not.toHaveBeenCalled();
  });
  it("starts once the phone reports ready when the plugin loads late", async () => {
    vi.resetModules();
    const fresh = await import("@/lib/onesignal-native");
    (window as NativeWindow).Capacitor = { isNativePlatform: () => true };
    fresh.initPush();
    fresh.syncPushUser("user-2");
    const initialize = vi.fn();
    const login = vi.fn();
    (window as NativeWindow).plugins = { OneSignal: { initialize, login, logout: vi.fn(), Notifications: { requestPermission: vi.fn() } } };
    document.dispatchEvent(new Event("deviceready"));
    expect(initialize).toHaveBeenCalledTimes(1);
    expect(login).toHaveBeenCalledWith("user-2");
  });

  it("is never requested on the website", () => {
    expect(pushPermissionPending()).toBe(false);
  });
  it("opens the system dialog only after the person allows it in Sidoo's own prompt", () => {
    const requestPermission = installNative();
    expect(pushPermissionPending()).toBe(true);
    expect(requestPermission).not.toHaveBeenCalled();
    answerPushPermission(true);
    expect(requestPermission).toHaveBeenCalledTimes(1);
    expect(pushPermissionPending()).toBe(false);
  });
  it("does not ask the system when the person says not now", () => {
    const requestPermission = installNative();
    answerPushPermission(false);
    expect(requestPermission).not.toHaveBeenCalled();
    expect(pushPermissionPending()).toBe(false);
  });
});
