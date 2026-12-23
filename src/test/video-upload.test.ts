import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MAX_UPLOAD_BYTES, TOO_BIG_MESSAGE, TOO_LONG_MESSAGE, bunnyFailureMessage, isAllowedPhoto, isAllowedVideo, parseHashtags, uploadBlockReason } from "@/lib/upload-rules";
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

describe("Upload pickers", () => {
  it("accepts JPG, PNG and WEBP photos only", () => {
    for (const type of ["image/jpeg", "image/png", "image/webp"]) expect(isAllowedPhoto({ name: "a", type })).toBe(true);
    expect(isAllowedPhoto({ name: "a.gif", type: "image/gif" })).toBe(false);
    expect(isAllowedPhoto({ name: "photo.JPG", type: "" })).toBe(true);
  });
  it("accepts MP4, MOV and WEBM videos only", () => {
    for (const type of ["video/mp4", "video/quicktime", "video/webm"]) expect(isAllowedVideo({ name: "a", type })).toBe(true);
    expect(isAllowedVideo({ name: "a.avi", type: "video/x-msvideo" })).toBe(false);
    expect(isAllowedVideo({ name: "clip.mov", type: "" })).toBe(true);
    expect(isAllowedVideo({ name: "photo.png", type: "image/png" })).toBe(false);
  });
});

describe("Bunny Stream upload", () => {
  it("shows the exact HTTP status and Bunny reply instead of a generic message", () => {
    expect(bunnyFailureMessage("The video could not be sent", 403, '{"message":"Invalid signature"}')).toBe('The video could not be sent: Bunny Stream answered HTTP 403 — {"message":"Invalid signature"}.');
    expect(bunnyFailureMessage("The video could not be sent", 401, "")).toBe("The video could not be sent: Bunny Stream answered HTTP 401 with no details.");
    expect(bunnyFailureMessage("The video could not be sent", null, "")).toContain("network error");
  });
  it("sends the file in resumable pieces and retries network failures", () => {
    const client = read("lib/video-upload.ts");
    expect(client).toContain("chunkSize: CHUNK_BYTES");
    expect(client).toContain("const RETRY_DELAYS = [0, 1000, 3000, 5000, 10000, 20000]");
  });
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
