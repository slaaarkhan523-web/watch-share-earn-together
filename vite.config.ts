// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { resolveSurface, routeIgnorePattern } from "./surface.config";

const root = path.dirname(fileURLToPath(import.meta.url));
// "app" = Android bundle (social + Coins), "web" = hosted website (earnings + admin).
const surface = resolveSurface(process.env);
const surfaceDir = path.resolve(root, "src/surface", surface);
// Production bundles leave out the other product's route files entirely. The dev server keeps
// every route (so types stay complete) and the root layout answers 404 for the other product.
const isBuild = process.argv.includes("build");

export default defineConfig({
  vite: {
    resolve: { alias: [{ find: /^@surface\//, replacement: `${surfaceDir}/` }] },
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
    // Generate the static shell required by Capacitor without changing SSR routes.
    spa: { enabled: true },
    ...(isBuild ? { router: { routeFileIgnorePattern: routeIgnorePattern(surface) } } : {}),
  },
});
