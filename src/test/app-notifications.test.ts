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
