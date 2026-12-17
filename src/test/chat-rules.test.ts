import { describe, expect, it } from "vitest";
import { chatListTime, chatStatus, photoSize, tickState, typingTopic } from "@/lib/chat-rules";

describe("chat rules", () => {
  it("shows one tick for sent, two for delivered and blue for seen", () => {
    expect(tickState({ delivered_at: null, read_at: null })).toBe("sent");
    expect(tickState({ delivered_at: "2026-12-17T05:00:00Z", read_at: null })).toBe("delivered");
    expect(tickState({ delivered_at: "2026-12-17T05:00:00Z", read_at: "2026-12-17T05:01:00Z" })).toBe("seen");
    expect(tickState({ delivered_at: null, read_at: "2026-12-17T05:01:00Z" })).toBe("seen");
  });

  it("shows typing before online, and online before last seen", () => {
    const now = new Date(2026, 11, 17, 12, 0);
    const lastSeen = new Date(2026, 11, 17, 9, 30).toISOString();
    expect(chatStatus({ typing: true, online: true, lastSeen }, now)).toBe("typing...");
    expect(chatStatus({ typing: false, online: true, lastSeen }, now)).toBe("Online");
    expect(chatStatus({ typing: false, online: false, lastSeen }, now)).toMatch(/^Last seen today at /);
    expect(chatStatus({ typing: false, online: false, lastSeen: new Date(2026, 11, 16, 9, 30).toISOString() }, now)).toMatch(/^Last seen yesterday at /);
    expect(chatStatus({ typing: false, online: false, lastSeen: null }, now)).toBe("");
  });

  it("labels chat boxes with the time today and the day before that", () => {
    const now = new Date(2026, 11, 17, 12, 0);
    expect(chatListTime(new Date(2026, 11, 16, 23, 0).toISOString(), now)).toBe("Yesterday");
    expect(chatListTime(new Date(2026, 11, 17, 8, 5).toISOString(), now)).toMatch(/8:05/);
    expect(chatListTime(new Date(2026, 11, 1, 8, 5).toISOString(), now)).not.toMatch(/8:05|Yesterday/);
  });

  it("puts both people of a chat in the same typing room", () => {
    expect(typingTopic("b", "a")).toBe(typingTopic("a", "b"));
    expect(typingTopic("a", "b")).toBe("typing:a:b");
  });

  it("scales large photos down and leaves small ones alone", () => {
    expect(photoSize(4000, 3000)).toEqual({ width: 1280, height: 960 });
    expect(photoSize(800, 600)).toEqual({ width: 800, height: 600 });
  });
});
