import { spawn, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve, join } from "node:path";

const root = resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const next = join(root, "node_modules/next/dist/bin/next");
let child;
let closing = false;
let restarting = false;
let failures = 0;
let started = 0;
const hash = (path) => existsSync(path)
  ? createHash("sha256").update(readFileSync(path)).digest("hex") : "missing";
function snapshot() {
  const git = (...params) => execFileSync("git", params, { cwd: root, encoding: "utf8", windowsHide: true }).trim();
  const gitDir = git("rev-parse", "--absolute-git-dir");
  if (existsSync(join(gitDir, "index.lock"))) return null;
  const routes = [];
  function visit(dir) {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) visit(path);
      else if (/^(page|layout|route|loading|error|not-found|template|default)\.[jt]sx?$/.test(entry.name)) routes.push(path);
    }
  }
  visit(join(root, "src/app"));
  return {
    head: git("rev-parse", "HEAD"),
    branch: git("rev-parse", "--abbrev-ref", "HEAD"),
    routes: routes.sort().join("|"),
    config: ["next.config.ts", "next.config.js", "next.config.mjs", "tsconfig.json", ".env", ".env.local", ".env.development", ".env.development.local"].map(p => hash(join(root, p))).join("|"),
    dependencies: ["package.json", "package-lock.json"].map(p => hash(join(root, p))).join("|"),
    schema: hash(join(root, "prisma/schema.prisma")),
  };
}
function stop() {
  return new Promise((done) => {
    if (!child || child.exitCode !== null) return done();
    const current = child;
    current.once("exit", done);
    if (process.platform === "win32") {
      // Only the process tree this launcher created; never stop an arbitrary port owner.
      const killer = spawn("taskkill", ["/pid", String(current.pid), "/T", "/F"], { windowsHide: true, stdio: "ignore" });
      killer.on("error", () => current.kill());
    } else current.kill("SIGTERM");
  });
}
function start() {
  if (child && child.exitCode === null && child.signalCode === null) return;
  started = Date.now();
  console.log("[local] Starting Next.js from the current checkout.");
  child = spawn(process.execPath, [next, "dev", "--hostname", "127.0.0.1", ...args], { cwd: root, stdio: "inherit", windowsHide: true });
  child.on("error", () => { console.error("[local] Could not start Next.js. Check Node and npm ci."); void shutdown(1); });
  const launched = child;
  child.on("exit", (code) => {
    if (child === launched) child = undefined;
    if (closing || restarting) return;
    if (code === 0) return void shutdown(0);
    if (Date.now() - started > 60000) failures = 0;
    if (++failures > 3) {
      console.error("[local] Repeated startup failure. Fix the error above and run npm run dev again.");
      void shutdown(1);
    } else setTimeout(() => { if (!closing) start(); }, 2000);
  });
}
async function shutdown(code) {
  if (closing) return;
  closing = true;
  clearInterval(timer);
  await stop();
  process.exitCode = code;
}
let current = snapshot();
if (!current) throw new Error("Git is updating the checkout. Try again when it finishes.");
let pending = "";
const timer = setInterval(async () => {
  if (closing || restarting) return;
  try {
    const fresh = snapshot();
    if (!fresh) return;
    const key = JSON.stringify(fresh);
    if (key === JSON.stringify(current)) { pending = ""; return; }
    if (key !== pending) { pending = key; return; } // Wait for two stable observations.
    restarting = true;
    if (fresh.dependencies !== current.dependencies || fresh.schema !== current.schema) {
      console.error("[local] Dependencies or Prisma schema changed. Stopping safely: run npm ci, npm run db:generate and review/apply local migrations, then npm run dev. No database changes are automatic.");
      await shutdown(1);
      return;
    }
    console.log("[local] Checkout, route structure or configuration changed; restarting to refresh routes.");
    await stop();
    current = fresh;
    pending = "";
    failures = 0;
    start();
  } catch {
    // A checkout can briefly remove files. Retry after it settles without exposing env contents.
    console.error("[local] Checkout is changing; waiting for a stable snapshot.");
  } finally { restarting = false; }
}, 2000);
process.on("SIGINT", () => { void shutdown(0); });
process.on("SIGTERM", () => { void shutdown(0); });
start();

