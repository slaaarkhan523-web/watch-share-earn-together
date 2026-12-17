import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PROFILE_COLUMNS, PROFILE_FIELDS, PROFILE_LIVE } from "../surface/app/config";
import { PROFILE_COLUMNS as WEB_COLUMNS } from "../surface/web/config";

describe("Account data the Android app downloads", () => {
  it("never asks for coin, cash, streak or referral fields", () => {
    expect(PROFILE_COLUMNS).not.toContain("*");
    expect(PROFILE_FIELDS.filter((f) => /coin|cash|earn|checkin|daily_|referr|violation/i.test(f))).toEqual([]);
    expect(PROFILE_FIELDS).toEqual(expect.arrayContaining(["id", "username", "display_name", "age_confirmed_at"]));
  });
  it("does not receive whole account rows through live updates", () => {
    expect(PROFILE_LIVE).toBe(false);
  });
  it("loads the account only through the product's own field list", () => {
    const source = readFileSync(path.resolve(__dirname, "../lib/app-context.tsx"), "utf8");
    expect(source).toContain('from("profiles").select(PROFILE_COLUMNS)');
    expect(source).not.toMatch(/from\("profiles"\)\.select\("\*"\)/);
    expect(WEB_COLUMNS).toBe("*");
  });
});
