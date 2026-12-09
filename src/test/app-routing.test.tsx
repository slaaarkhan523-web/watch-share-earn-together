import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("matches the dedicated admin console", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/admin");

    expect(matches.at(-1)?.routeId).toBe("/admin");
  });

  // Preview links, bookmarks and typed URLs that are not app routes must reach the Sidoo
  // interface through the SPA fallback instead of stopping on the 404 screen.
  it.each(["/app", "/home", "/feed", "/index", "/deep/link/path"])(
    "routes %s to the SPA fallback instead of not found",
    (path) => {
      const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

      const matches = router.matchRoutes(path);

      expect(matches.at(-1)?.routeId).toBe("/$");
    },
  );

  it.each([
    "/",
    "/search",
    "/upload",
    "/wallet",
    "/chats",
    "/profile",
    "/settings",
    "/leaderboard",
    "/notifications",
    "/monetization",
  ])("still resolves the real app route %s", (path) => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes(path);

    expect(matches.at(-1)?.routeId).toBe(path);
  });
});
