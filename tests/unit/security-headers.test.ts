import { test } from "node:test";
import assert from "node:assert/strict";
import { contentSecurityPolicy } from "../../src/lib/security-headers";
await test("production scripts require a nonce and cannot evaluate strings", () => {
  const csp = contentSecurityPolicy("random-value", false, true);
  const scripts = csp
    .split(";")
    .find((s) => s.trim().startsWith("script-src"))!;
  assert.ok(scripts.includes("'nonce-random-value'"));
  assert.ok(!scripts.includes("unsafe-inline"));
  assert.ok(!scripts.includes("unsafe-eval"));
  assert.ok(csp.includes("upgrade-insecure-requests"));
  assert.ok(
    !contentSecurityPolicy("local", true, false).includes(
      "upgrade-insecure-requests",
    ),
  );
});
