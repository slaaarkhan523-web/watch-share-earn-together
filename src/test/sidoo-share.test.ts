import { afterEach, describe, expect, it, vi } from "vitest";
import { SIDOO_STORE_URL, shareSidoo, sidooSharePayload } from "../lib/sidoo-share";

afterEach(() => vi.restoreAllMocks());
describe("Sidoo sharing", () => {
  it("uses the exact store link and requested share text", () => {
    expect(sidooSharePayload()).toEqual({ title: "Sidoo", text: "Sidoo - Short Video Social App", url: "https://play.google.com/store/apps/details?id=com.sidoo.app" });
  });
  it("keeps referral codes in the invite without changing the store link", () => {
    expect(sidooSharePayload("Referral code: 2D737A03")).toEqual({ title: "Sidoo", text: "Sidoo - Short Video Social App\nReferral code: 2D737A03", url: SIDOO_STORE_URL });
  });
  it("does not count a dismissed share as shared", async () => {
    Object.defineProperty(navigator, "share", { configurable: true, value: vi.fn().mockRejectedValue(new DOMException("Dismissed", "AbortError")) });
    expect(await shareSidoo()).toBe("cancelled");
  });
});