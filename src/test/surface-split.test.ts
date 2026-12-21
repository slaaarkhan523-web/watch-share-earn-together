import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { APP_ROUTE_FILES, SHARED_ROUTE_FILES, WEB_ROUTE_FILES, resolveSurface, routeIgnorePattern } from "../../surface.config";
import { ROUTE_SEGMENTS as APP_SEGMENTS } from "@/surface/app/config";
import { ROUTE_SEGMENTS as WEB_SEGMENTS } from "@/surface/web/config";
import { pathAllowed } from "@/lib/surface-paths";

const src = path.resolve(__dirname, "..");
const segment = (file: string) => (file === "index.tsx" ? "" : (file.replace(/\.tsx?$/, "").split(/[._]/)[0] ?? ""));

describe("Android app and website split", () => {
  it("assigns every route file to the app, the website or both", () => {
    const files = readdirSync(path.join(src, "routes")).filter((name) => name !== "README.md").sort();
    expect([...SHARED_ROUTE_FILES, ...APP_ROUTE_FILES, ...WEB_ROUTE_FILES].sort()).toEqual(files);
  });

  it("serves only its own pages on each product", () => {
    const pages = (files: readonly string[]) => files.filter((f) => f !== "__root.tsx" && f !== "api").map(segment);
    expect([...APP_SEGMENTS].sort()).toEqual([...new Set(pages([...SHARED_ROUTE_FILES, ...APP_ROUTE_FILES]))].sort());
    expect([...WEB_SEGMENTS].sort()).toEqual([...new Set(pages([...SHARED_ROUTE_FILES, ...WEB_ROUTE_FILES]))].sort());
  });

  it("keeps earning, wallet, coins and admin pages out of the Android app", () => {
    for (const p of ["/wallet", "/admin", "/admin/login", "/rules", "/post/abc", "/leaderboard", "/reset-password", "/coins", "/delete-account"]) {
      expect(pathAllowed(APP_SEGMENTS, p), p).toBe(false);
    }
    for (const p of ["/", "/upload", "/search", "/chats", "/profile", "/notifications", "/settings", "/help", "/privacy", "/terms", "/user/abc"]) {
      expect(pathAllowed(APP_SEGMENTS, p), p).toBe(true);
    }
  });

  it("keeps posting, feed and chat pages off the website", () => {
    for (const p of ["/upload", "/search", "/chats", "/profile", "/notifications", "/settings", "/user/abc"]) {
      expect(pathAllowed(WEB_SEGMENTS, p), p).toBe(false);
    }
    for (const p of ["/", "/rules", "/admin", "/admin/login", "/post/abc", "/wallet", "/coins", "/delete-account", "/privacy", "/terms"]) {
      expect(pathAllowed(WEB_SEGMENTS, p), p).toBe(true);
    }
  });

  it("leaves the other product's route files out of each production bundle", () => {
    const app = new RegExp(routeIgnorePattern("app"));
    for (const f of WEB_ROUTE_FILES) expect(app.test(f), f).toBe(true);
    for (const f of [...SHARED_ROUTE_FILES, ...APP_ROUTE_FILES, "public"]) expect(app.test(f), f).toBe(false);
    const web = new RegExp(routeIgnorePattern("web"));
    for (const f of APP_ROUTE_FILES) expect(web.test(f), f).toBe(true);
    for (const f of [...SHARED_ROUTE_FILES, ...WEB_ROUTE_FILES, "public", "$videoId.tsx"]) expect(web.test(f), f).toBe(false);
  });

  it("builds the website on Lovable hosting and the Android app on the owner's computer", () => {
    expect(resolveSurface({ LOVABLE_SANDBOX: "1" })).toBe("web");
    expect(resolveSurface({ DEV_SERVER__PROJECT_PATH: "/dev-server" })).toBe("web");
    expect(resolveSurface({})).toBe("app");
    expect(resolveSurface({ SIDOO_TARGET: "web" })).toBe("web");
    expect(resolveSurface({ LOVABLE_SANDBOX: "1", SIDOO_TARGET: "app" })).toBe("app");
  });

  it("never lets an app screen import earning, coins, admin or server-only code", () => {
    const resolve = (from: string, spec: string): string | null => {
      const base = spec.startsWith("@surface/") ? path.join(src, "surface/app", spec.slice(9))
        : spec.startsWith("@/") ? path.join(src, spec.slice(2))
        : spec.startsWith(".") ? path.resolve(path.dirname(from), spec) : null;
      if (!base) return null;
      const clean = base.replace(/\?.*$/, "");
      for (const candidate of [clean, `${clean}.ts`, `${clean}.tsx`, path.join(clean, "index.ts")]) {
        if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
      }
      return null;
    };
    const seen = new Set<string>();
    const queue = [...SHARED_ROUTE_FILES, ...APP_ROUTE_FILES].map((f) => path.join(src, "routes", f));
    while (queue.length > 0) {
      const file = queue.pop();
      if (!file || seen.has(file)) continue;
      seen.add(file);
      if (!/\.(tsx?|css)$/.test(file)) continue;
      const text = readFileSync(file, "utf8");
      for (const match of text.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)) {
        if (/^import type\b/.test(text.slice(text.lastIndexOf("\n", match.index) + 1, match.index + 12))) continue;
        const next = resolve(file, match[1] ?? "");
        if (next) queue.push(next);
      }
    }
    const reached = [...seen].map((f) => path.relative(src, f));
    expect(reached).toContain("components/VideoFeed.tsx");
    expect(reached.filter((f) => /coin|streak|boost|reward|referral/i.test(f))).toEqual([]);
    expect(reached.filter((f) => /earning|admin|payout|wallet|PostEarnings|ReferralStatus|\.functions\.|\.server\.|surface\/web/i.test(f))).toEqual([]);
    // The owner's banned words must not appear anywhere in the Android app's own code or text.
    // (The generated database type list is types only and never ships.)
    const banned = /\bearn|coin|money|\bcash|reward|wallet|watch\s?ad|boost|payout|streak|withdraw|referral|invite/i;
    const hits = [...seen]
      .filter((f) => /\.(tsx?|css)$/.test(f) && !f.endsWith("integrations/supabase/types.ts"))
      .flatMap((f) => readFileSync(f, "utf8").split("\n").filter((line) => banned.test(line)).map((line) => `${path.relative(src, f)}: ${line.trim().slice(0, 80)}`));
    expect(hits).toEqual([]);
  });
});
