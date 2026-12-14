import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile, access } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

const script = fileURLToPath(new URL("./prepare-capacitor-dist.mjs", import.meta.url));

for (const hosted of [false, true]) {
  test(`prepare Capacitor entry (${hosted ? "hosted" : "fresh download"})`, async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "sidoo-dist-test-"));
    try {
      const source = path.join(root, hosted ? "dist/client" : ".output/public");
      await mkdir(source, { recursive: true });
      await mkdir(path.join(root, "dist/server"), { recursive: true });
      await writeFile(path.join(source, "_shell.html"), "<html>static shell</html>");
      await writeFile(path.join(root, "dist/server/private.js"), "server-only");
      const env = { ...process.env };
      delete env.DEV_SERVER__PROJECT_PATH;
      delete env.LOVABLE_SANDBOX;
      if (hosted) env.LOVABLE_SANDBOX = "1";
      execFileSync(process.execPath, [script], { cwd: root, env });
      assert.equal(await readFile(path.join(root, "dist/index.html"), "utf8"), "<html>static shell</html>");
      if (hosted) {
        assert.equal(await readFile(path.join(root, "dist/server/private.js"), "utf8"), "server-only");
      } else {
        await assert.rejects(access(path.join(root, "dist/server")));
        await assert.rejects(access(path.join(root, "dist/client")));
      }
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
}