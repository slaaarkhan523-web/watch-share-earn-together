import { describe, expect, it } from "vitest";
import { canManage, remoteConfigSchema, uploadUsage, UPLOAD_LIMITS } from "../lib/admin-rules";

describe("admin permissions", () => {
  const sub = { mainAdmin: false, users: true, videos: false, withdraws: false };
  it("allows sub-admins to manage only their assigned users permission", () => {
    expect(canManage(sub, "users")).toBe(true);
    expect(canManage(sub, "videos")).toBe(false);
    expect(canManage(sub, "withdraws")).toBe(false);
  });
  it("never lets a sub-admin change settings", () => {
    expect(canManage({ ...sub, videos: true, withdraws: true }, "settings")).toBe(false);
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
    const config = { app_name: "Sidoo", logo_url: "", announcement: "", daily_upload_limit: 4 };
    expect(remoteConfigSchema.safeParse(config).success).toBe(false);
    for (const limit of UPLOAD_LIMITS) expect(remoteConfigSchema.safeParse({ ...config, daily_upload_limit: limit }).success).toBe(true);
  });
  it("never exhausts the unlimited option", () => {
    expect(uploadUsage(200, 0).exhausted).toBe(false);
  });
});
import { isAdminEmail } from "../lib/admin-rules";
describe("owner-only admin", () => {
  it("accepts only the owner email", () => {
    expect(isAdminEmail(" SALSSLA0119@gmail.com ")).toBe(true);
    expect(isAdminEmail("slaaarkhan523@gmail.com")).toBe(false);
    expect(isAdminEmail(null)).toBe(false);
  });
});
import { withdrawalApprovalOutcome } from "../lib/admin-rules";
describe("sub-admin withdrawal approval", () => {
  const sub = { mainAdmin: false, users: false, videos: false, withdraws: true };
  it("sends a sub-admin approval to Pending Main Admin Approval", () => {
    expect(withdrawalApprovalOutcome(sub, "pending")).toBe("forward");
    expect(withdrawalApprovalOutcome(sub, "pending_main_approval")).toBe("denied");
  });
  it("lets only the main admin finish the approval", () => {
    expect(withdrawalApprovalOutcome({ ...sub, mainAdmin: true }, "pending_main_approval")).toBe("approve");
  });
});
import { payoutBlocker } from "../lib/admin-rules";
describe("payout source balance", () => {
  it("blocks approval when the selected source has low balance", () => {
    expect(payoutBlocker(500, 550)).toContain("Low balance");
    expect(payoutBlocker(550, 550)).toBeNull();
  });
});
