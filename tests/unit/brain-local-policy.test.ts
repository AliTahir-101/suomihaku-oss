import test from "node:test";
import assert from "node:assert/strict";
import {
  brainPreviewEnabled,
  brainLocalConnection,
} from "../../src/lib/brain/local-policy";
void test("Brain screen is opt-in and disabled outside local, even with a flag", () => {
  for (const APP_ENV of [undefined, "production", "preview", "development"]) {
    assert.equal(
      brainPreviewEnabled({ APP_ENV, BRAIN_PREVIEW_ENABLED: "true" }),
      false,
    );
    assert.throws(() =>
      brainLocalConnection({ APP_ENV, BRAIN_PREVIEW_ENABLED: "true" }),
    );
  }
  assert.equal(brainPreviewEnabled({ APP_ENV: "local" }), false);
});
void test("Brain connection rejects remote databases and application-owner credentials", () => {
  const env = { APP_ENV: "local", BRAIN_PREVIEW_ENABLED: "true" };
  for (const BRAIN_DATABASE_URL of [
    "postgres://suomihaku_brain_local:fake@example.com/suomihaku_local",
    "postgres://postgres:fake@localhost/suomihaku_local",
    "postgres://suomihaku_brain_local:fake@localhost/production",
  ])
    assert.throws(() => brainLocalConnection({ ...env, BRAIN_DATABASE_URL }));
  assert.ok(
    brainLocalConnection({
      ...env,
      BRAIN_DATABASE_URL:
        "postgres://suomihaku_brain_local:fake@localhost/suomihaku_local",
    }),
  );
});
