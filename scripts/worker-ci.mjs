import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
if (process.platform !== "linux")
  throw new Error("Worker verification must run in Linux");
if (!process.env.DATABASE_URL || process.env.APP_ENV !== "local")
  throw new Error("Load the local CI environment");
const env = {
  ...process.env,
  CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE:
    process.env.DATABASE_URL,
};
const worker = spawn(
  process.execPath,
  [
    "node_modules/wrangler/bin/wrangler.js",
    "dev",
    "--ip",
    "127.0.0.1",
    "--port",
    "18788",
    "--inspector-port",
    "19239",
  ],
  { env, stdio: "inherit" },
);
try {
  let ready = false;
  for (let attempt = 0; attempt < 90; attempt++) {
    if (worker.exitCode !== null) throw new Error("Worker exited before ready");
    try {
      const response = await fetch("http://127.0.0.1:18788/api/health", {
        signal: AbortSignal.timeout(1000),
      });
      if (response.ok) {
        ready = true;
        break;
      }
    } catch {
      /* Startup is bounded below. */
    }
    await delay(1000);
  }
  assert.ok(ready, "Worker startup deadline exceeded");
  const db = await fetch("http://127.0.0.1:18788/api/ready", {
    signal: AbortSignal.timeout(10000),
  });
  assert.equal(db.status, 200, "Worker must reach the migrated local database");
  const tests = spawn(
    process.execPath,
    ["node_modules/@playwright/test/cli.js", "test"],
    {
      env: {
        ...env,
        E2E_BASE_URL: "http://127.0.0.1:18788",
        E2E_ADMIN_EMAIL: "admin-worker@example.test",
      },
      stdio: "inherit",
    },
  );
  const code = await new Promise((resolve, reject) => {
    tests.once("error", reject);
    tests.once("exit", resolve);
  });
  assert.equal(code, 0, "Worker browser checks failed");
} finally {
  worker.kill("SIGTERM");
  await Promise.race([
    new Promise((resolve) => worker.once("exit", resolve)),
    delay(5000),
  ]);
  if (worker.exitCode === null) worker.kill("SIGKILL");
}
