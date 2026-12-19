import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MAX_UPLOAD_BYTES, TOO_BIG_MESSAGE, TOO_LONG_MESSAGE, parseHashtags, uploadBlockReason } from "@/lib/upload-rules";
import { playbackUrl, tusSignature } from "@/lib/bunny.server";

const read = (file: string) => readFileSync(path.resolve(__dirname, "..", file), "utf8");

describe("New video limits", () => {
  it("stops a video longer than 3 minutes", () => {
    expect(uploadBlockReason(180.5, 1024)).toBe(TOO_LONG_MESSAGE);
    expect(uploadBlockReason(180, 1024)).toBeNull();
  });
  it("stops a video larger than 100 MB", () => {
    expect(MAX_UPLOAD_BYTES).toBe(104857600);
    expect(uploadBlockReason(20, MAX_UPLOAD_BYTES + 1)).toBe(TOO_BIG_MESSAGE);
    expect(uploadBlockReason(20, MAX_UPLOAD_BYTES)).toBeNull();
    expect(uploadBlockReason(null, MAX_UPLOAD_BYTES + 1)).toBe(TOO_BIG_MESSAGE);
  });
  it("turns free text into hashtags", () => {
    expect(parseHashtags("sidoo, #fun  new")).toEqual(["#sidoo", "#fun", "#new"]);
  });
});

describe("Bunny Stream upload", () => {
  it("signs uploads as SHA256(libraryId + apiKey + expiration + videoId)", async () => {
    const expected = createHash("sha256").update("123" + "secret-key" + "1700000000" + "abc-def").digest("hex");
    expect(await tusSignature("123", "secret-key", 1700000000, "abc-def")).toBe(expected);
    expect(expected).toMatch(/^[0-9a-f]{64}$/);
  });
  it("builds the playback address", () => {
    expect(playbackUrl("vz-1.b-cdn.net", "abc")).toBe("https://vz-1.b-cdn.net/abc/playlist.m3u8");
  });
  it("keeps the Bunny key on the server and never falls back to app storage", () => {
    const client = read("lib/video-upload.ts") + read("routes/upload.tsx");
    expect(client).not.toMatch(/BUNNY_|AccessKey|\.storage\b/);
    expect(client).toContain("https://video.bunnycdn.com/tusupload");
    const server = read("routes/api/public/video-upload.ts");
    expect(server).toContain("json({ videoId, libraryId: cfg.libraryId, expiration, signature }, 200)");
  });
});
