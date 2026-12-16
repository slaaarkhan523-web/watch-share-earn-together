import { describe, expect, it } from "vitest";
import { ageInYears, isOldEnough } from "@/lib/age-gate";

describe("13+ age gate", () => {
  const today = new Date(2026, 11, 17);
  it("lets someone in on their 13th birthday, not the day before", () => {
    expect(isOldEnough("2013-12-17", today)).toBe(true);
    expect(isOldEnough("2013-12-18", today)).toBe(false);
    expect(ageInYears("2013-12-18", today)).toBe(12);
  });
  it("accepts adults and refuses younger children", () => {
    expect(isOldEnough("1995-03-02", today)).toBe(true);
    expect(isOldEnough("2020-01-01", today)).toBe(false);
  });
  it("refuses dates that are not a real past date of birth", () => {
    for (const value of ["", "2013-02-30", "2030-01-01", "1800-01-01", "17/12/2000"]) {
      expect(ageInYears(value, today), value).toBeNull();
      expect(isOldEnough(value, today), value).toBe(false);
    }
  });
});
