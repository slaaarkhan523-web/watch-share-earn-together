import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { APP_NOTIFICATION_TYPES, appAlertFilter, prependNotification } from "../lib/notification-list";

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

describe("alerts delivered live to the app", () => {
  it("listens only for the social alert kinds, never by plain owner id", () => {
    expect(appAlertFilter("abc")).toBe("app_user_id=eq.abc");
    for (const file of ["routes/notifications.tsx", "components/NotificationBell.tsx", "components/NotificationPopup.tsx"]) {
      const source = readFileSync(path.resolve(__dirname, "..", file), "utf8");
      expect(source).toContain('table: "notifications", filter: appAlertFilter(user.id)');
      expect(source).not.toContain("filter: `user_id=eq.");
    }
  });
  it("marks the same kinds in the database as the app lists", () => {
    const migrations = path.resolve(__dirname, "../../drizzle/migrations/0032_notifications_app_user_id.sql");
    const kinds = [...(readFileSync(migrations, "utf8").match(/IN \(([^)]*)\)/)?.[1] ?? "").matchAll(/'([a-z]+)'/g)].map((m) => m[1]);
    expect(kinds.sort()).toEqual([...APP_NOTIFICATION_TYPES].sort());
  });
});
