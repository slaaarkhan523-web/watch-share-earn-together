import { access, cp, readdir, rm } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const dist = path.join(root, "dist");
const hostedClient = path.join(dist, "client");
const standalonePublic = path.join(root, ".output", "public");
const isLovableBuild =
  process.env.LOVABLE_SANDBOX === "1" || Boolean(process.env.DEV_SERVER__PROJECT_PATH);

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function ensureEntry(publicDirectory) {
  const index = path.join(publicDirectory, "index.html");
  if (await exists(index)) return;
  const shell = path.join(publicDirectory, "_shell.html");
  if (!(await exists(shell))) {
    throw new Error(`Build did not create a static entry in ${publicDirectory}`);
  }
  // TanStack SPA mode emits _shell.html; Capacitor requires index.html.
  await cp(shell, index);
}

if (isLovableBuild) {
  // Lovable hosting needs dist/client and dist/server. Also expose the public
  // client at the dist root without removing either hosting output directory.
  await ensureEntry(hostedClient);
  for (const entry of await readdir(hostedClient)) {
    await cp(path.join(hostedClient, entry), path.join(dist, entry), { recursive: true });
  }
} else {
  // A fresh local download keeps its deployable server in .output/server.
  // Replace Vite's intermediate dist with public-only files for Capacitor.
  await ensureEntry(standalonePublic);
  await rm(dist, { recursive: true, force: true });
  await cp(standalonePublic, dist, { recursive: true });
}

if (!(await exists(path.join(dist, "index.html")))) {
  throw new Error("Capacitor web assets are missing dist/index.html");
}

console.log("Capacitor web assets ready: dist/index.html");
