import { describe, expect, it } from "vitest";
import { canDeleteComment, emptyListText, profileList, timeAgo } from "@/lib/social-rules";

describe("profile lists", () => {
  it("opens followers and following on any profile, but likes only on the owner's profile", () => {
    expect(profileList("followers", false)).toBe("followers");
    expect(profileList("following", false)).toBe("following");
    expect(profileList("likes", true)).toBe("likes");
    expect(profileList("likes", false)).toBeNull();
    expect(profileList("unknown", true)).toBeNull();
  });

  it("has a specific empty message for each list", () => {
    expect(emptyListText("followers")).toBe("No followers yet");
    expect(emptyListText("following")).toBe("Not following anyone yet");
    expect(emptyListText("likes")).toBe("No likes yet");
  });
});

describe("comments", () => {
  const comment = { user_id: "author" };

  it("lets the author and video owner delete, but nobody else", () => {
    expect(canDeleteComment(comment, "author", "owner")).toBe(true);
    expect(canDeleteComment(comment, "owner", "owner")).toBe(true);
    expect(canDeleteComment(comment, "someone-else", "owner")).toBe(false);
    expect(canDeleteComment(comment, null, "owner")).toBe(false);
  });

  it("formats recent ages and falls back to a date", () => {
    const now = new Date("2026-12-22T12:00:00Z");
    expect(timeAgo("2026-12-22T11:59:40Z", now)).toBe("Just now");
    expect(timeAgo("2026-12-22T11:55:00Z", now)).toBe("5m");
    expect(timeAgo("2026-12-22T09:00:00Z", now)).toBe("3h");
    expect(timeAgo("2026-12-20T12:00:00Z", now)).toBe("2d");
    expect(timeAgo("not-a-date", now)).toBe("");
  });
});
