import { test } from "node:test";
import assert from "node:assert/strict";
import { validateTargets } from "../../scripts/data-transfer/transfer";
const source = "postgresql://local:local@127.0.0.1:5433/suomihaku_local";
const testDb =
  "postgresql://local:local@127.0.0.1:5433/suomihaku_test_0123456789abcdef0123456789abcdef";
void test("data transfer accepts only isolated local destinations", () => {
  assert.ok(validateTargets(source, testDb));
  for (const url of [
    source,
    testDb.replace("127.0.0.1", "example.neon.tech"),
    testDb + "?sslmode=require",
    testDb.replace("suomihaku_test_", "production_"),
  ])
    assert.throws(() => validateTargets(source, url));
  assert.throws(() => validateTargets(testDb, source));
});
void test("cloud transfer requires the exact isolated endpoint and explicit opt-in", () => {
  const url =
    "postgresql://test:contributor@example.test/suomihaku_rehearsal?sslmode=require";
  assert.throws(() => validateTargets(source, url));
  assert.ok(validateTargets(source, url, true));
  for (const bad of [
    url.replace("young-mud", "production"),
    url.replace("suomihaku_rehearsal", "neondb"),
    url.replace("require", "disable"),
    url + "&host=example.com",
    url.replace("postgresql:", "http:"),
  ])
    assert.throws(() => validateTargets(source, bad, true));
});

await test("production bootstrap is explicit and pinned to its dedicated database", () => {
  const source = "postgresql://localhost/suomihaku_local";
  const target =
    "postgresql://ep-example-endpoint.eu-central-1.aws.neon.tech/suomihaku_production?sslmode=verify-full";
  assert.throws(() => validateTargets(source, target));
  assert.throws(() => validateTargets(source, target, true));
  assert.equal(
    validateTargets(source, target, false, true).destination,
    "example-project/suomihaku_production",
  );
  assert.throws(() =>
    validateTargets(
      source,
      target.replace("suomihaku_production", "other"),
      false,
      true,
    ),
  );
});
