import { describe, expect, it } from "vitest";
import { canManage, remoteConfigSchema, uploadUsage, UPLOAD_LIMITS } from "../lib/admin-rules";

describe("admin permissions", () => {
  const sub = { mainAdmin: false, users: true, videos: false, withdraws: false, monetization: false };
  it("allows sub-admins to manage only their assigned users permission", () => {
    expect(canManage(sub, "users")).toBe(true);
    expect(canManage(sub, "videos")).toBe(false);
    expect(canManage(sub, "withdraws")).toBe(false);
  });
  it("never lets a sub-admin change settings", () => {
    expect(canManage({ ...sub, videos: true, withdraws: true }, "settings")).toBe(false);
  });
  it("grants monetization settings only with the explicit permission", () => {
    expect(canManage(sub, "monetization")).toBe(false);
    expect(canManage({ ...sub, monetization: true }, "monetization")).toBe(true);
  });
  it("lets the main admin manage every section", () => {
    expect(canManage({ ...sub, mainAdmin: true }, "settings")).toBe(true);
  });
});
describe("daily upload limit", () => {
  it("defaults to two uploads and shows Aaj 1/2 after one", () => {
    expect(uploadUsage(1).label).toBe("Aaj 1/2");
    expect(uploadUsage(1).exhausted).toBe(false);
  });
  it("shows the exhaustion message after two uploads", () => {
    expect(uploadUsage(2).exhausted).toBe(true);
    expect(uploadUsage(2).message).toBe("Aaj ki limit khatam ho gay");
  });
  it("allows exactly the requested configurable limits", () => {
    expect(UPLOAD_LIMITS).toEqual([1, 2, 3, 5, 10, 0]);
    const config = { app_name: "Sidoo", logo_url: "", announcement: "", coins_per_1000_pkr: 100, minimum_withdraw_coins: 0, daily_upload_limit: 4 };
    expect(remoteConfigSchema.safeParse(config).success).toBe(false);
    for (const limit of UPLOAD_LIMITS) expect(remoteConfigSchema.safeParse({ ...config, daily_upload_limit: limit }).success).toBe(true);
  });
  it("never exhausts the unlimited option", () => {
    expect(uploadUsage(200, 0).exhausted).toBe(false);
  });
});