import { describe, expect, it } from "vitest";
import { prependNotification } from "../lib/notification-list";

describe("live notifications", () => {
  it("never duplicates a replayed notification", () => {
    expect(prependNotification([{ id: "a" }, { id: "b" }], { id: "a" })).toEqual([{ id: "a" }, { id: "b" }]);
  });
  it("keeps only the latest 50 alerts in memory", () => {
    const list = Array.from({ length: 50 }, (_, index) => ({ id: String(index) }));
    const next = prependNotification(list, { id: "new" });
    expect(next).toHaveLength(50);
    expect(next[0]?.id).toBe("new");
    expect(next.some(item => item.id === "49")).toBe(false);
  });
});