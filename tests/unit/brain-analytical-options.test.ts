import test from "node:test";
import assert from "node:assert/strict";
import { resolveRankingOrder } from "../../src/lib/brain/analytical-options";
void test("ordering refinement retains prior order and rejects unknown operations", async () => {
  for (const value of [
    null,
    { order: "DROP TABLE" },
    { order: "value", sql: "SELECT *" },
    { order: { toString: () => "value" } },
  ])
    await assert.rejects(
      resolveRankingOrder(
        "Question",
        undefined,
        AbortSignal.timeout(1000),
        true,
        async () => value,
      ),
    );
  assert.equal(
    await resolveRankingOrder(
      "Add comparison",
      "value",
      AbortSignal.timeout(1000),
      true,
      async () => ({ order: "retain" }),
    ),
    "value",
  );
  assert.equal(
    await resolveRankingOrder(
      "A different year",
      "percent-change",
      AbortSignal.timeout(1000),
      true,
      async () => ({ order: "retain" }),
    ),
    "percent-change",
  );
  assert.equal(
    await resolveRankingOrder(
      "Unknown sort metric",
      undefined,
      AbortSignal.timeout(1000),
      true,
      async () => ({ order: "clarify" }),
    ),
    null,
  );
});
