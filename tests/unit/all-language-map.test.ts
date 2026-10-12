import test from "node:test";
import assert from "node:assert/strict";
import { statisticsFilters } from "../../src/lib/statistics/filters";
void test("map accepts a published language beyond curated choices and rejects unknown codes", () => {
  assert.equal(
    statisticsFilters(
      new URLSearchParams("measure=named:bn"),
      ["2025"],
      [{ code: "bn" }],
    ).metric,
    "named:bn",
  );
  assert.equal(
    statisticsFilters(
      new URLSearchParams("measure=named:zzz"),
      ["2025"],
      [{ code: "bn" }],
    ).metric,
    "growth",
  );
});
