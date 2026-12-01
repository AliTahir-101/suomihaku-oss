import { test } from "node:test";
import assert from "node:assert/strict";
import { localDatabaseTarget, readEnvironment } from "../../src/lib/config";
import { isLocale } from "../../src/lib/i18n";

await test("local defaults need no cloud provider credentials", () => {
  assert.deepEqual(readEnvironment({}), {
    environment: "local",
    sourceMode: "fixture",
    aiMode: "fake",
  });
});
await test("production rejects fixture mode and invalid configuration", () => {
  for (const env of [
    { APP_ENV: "production" },
    { APP_ENV: "preview", SOURCE_MODE: "typo" },
    { APP_ENV: "typo" },
  ])
    assert.throws(() => readEnvironment(env));
});
await test("local write guard rejects remote, ambiguous and wrong database targets", () => {
  for (const value of [
    undefined,
    "not-a-url",
    "https://localhost/suomihaku_local",
    "postgresql://prod.neon.tech/suomihaku_local",
    "postgresql://localhost/production",
    "postgresql://localhost/suomihaku_local?host=remote",
    "postgresql://localhost/suomihaku_local#fragment",
  ])
    assert.throws(() => localDatabaseTarget(value));
  assert.equal(
    localDatabaseTarget("postgresql://localhost/suomihaku_local").database,
    "suomihaku_local",
  );
  assert.equal(
    localDatabaseTarget("postgresql://db/suomihaku_test_" + "a".repeat(32))
      .host,
    "db",
  );
});
await test("unknown locales are rejected", () => {
  for (const value of ["en", "fi", "sv"]) assert.equal(isLocale(value), true);
  assert.equal(isLocale("de"), false);
});

await test("local Worker config cannot select a real cloud database", async () => {
  const { readFile } = await import("node:fs/promises");
  const config = JSON.parse(
    await readFile(new URL("../../wrangler.jsonc", import.meta.url), "utf8"),
  );
  assert.equal(config.workers_dev, false);
  assert.equal(config.preview_urls, false);
  assert.equal(config.vars.APP_ENV, "local");
  assert.equal(config.hyperdrive[0].id, "YOUR_KV_NAMESPACE_ID");
  assert.equal(
    localDatabaseTarget(config.hyperdrive[0].localConnectionString).database,
    "suomihaku_local",
  );
});

await test("production can explicitly disable AI without permitting fake data", () => {
  assert.equal(
    readEnvironment({
      APP_ENV: "production",
      SOURCE_MODE: "live",
      AI_MODE: "disabled",
    }).aiMode,
    "disabled",
  );
  assert.throws(() =>
    readEnvironment({
      APP_ENV: "production",
      SOURCE_MODE: "fixture",
      AI_MODE: "disabled",
    }),
  );
  assert.throws(() =>
    readEnvironment({
      APP_ENV: "production",
      SOURCE_MODE: "live",
      AI_MODE: "fake",
    }),
  );
});
