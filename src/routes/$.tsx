import { createFileRoute, notFound, redirect } from "@tanstack/react-router";

/**
 * SPA fallback for the Sidoo entry point.
 *
 * The app is served at "/", so a hosting preview link, an old bookmark or a mistyped
 * path (for example /app, /home or /feed) must open the Sidoo interface instead of a
 * dead-end "404 — Page not found" screen. Every unmatched page path is sent to the
 * feed, while missing static files (a request that ends in a file extension) keep
 * returning a real 404 so a broken asset is never answered with HTML.
 */
export const Route = createFileRoute("/$")({
  beforeLoad: ({ location }) => {
    const looksLikeAsset = /\.[a-z0-9]{1,8}$/i.test(location.pathname);
    if (looksLikeAsset) throw notFound();
    throw redirect({ to: "/", replace: true });
  },
});
