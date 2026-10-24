import test from "node:test";
import assert from "node:assert/strict";
import { resolveExtremumPreference } from "../../src/lib/brain/preference-order";
void test("preference interpretation preserves ordering and rejects unsafe or ambiguous operations", async () => {
  for (const order of ["lowest", "highest"] as const)
    assert.equal(
      await resolveExtremumPreference(
        "question",
        "frost",
        undefined,
        AbortSignal.timeout(1000),
        true,
        async () => ({ order }),
      ),
      order,
    );
  assert.equal(
    await resolveExtremumPreference(
      "follow-up",
      "frost",
      "highest",
      AbortSignal.timeout(1000),
      true,
      async () => ({ order: "retain" }),
    ),
    "highest",
  );
  assert.equal(
    await resolveExtremumPreference(
      "question",
      "mean",
      undefined,
      AbortSignal.timeout(1000),
      true,
      async () => ({ order: "retain" }),
    ),
    null,
  );
  for (const raw of [
    null,
    { order: "DROP" },
    { order: "lowest", sql: "SELECT *" },
  ])
    await assert.rejects(() =>
      resolveExtremumPreference(
        "question",
        "frost",
        undefined,
        AbortSignal.timeout(1000),
        true,
        async () => raw,
      ),
    );
});
