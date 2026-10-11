import test from "node:test";
import assert from "node:assert/strict";
import { statisticsFilters } from "../../src/lib/statistics/filters";
void test("statistics links restore municipality, measure and available year", () => {
  assert.deepEqual(
    statisticsFilters(
      new URLSearchParams("municipality=KU837&measure=population&year=2024"),
      ["2024", "2025"],
    ),
    { code: "KU837", metric: "population", year: "2024" },
  );
});
void test("unknown, missing and outdated URL filters use valid defaults", () => {
  for (const query of ["", "municipality=bad&measure=bad&year=1900"])
    assert.deepEqual(
      statisticsFilters(new URLSearchParams(query), ["2024", "2025"]),
      { code: "KU091", metric: "growth", year: "2025" },
    );
  assert.equal(
    statisticsFilters(new URLSearchParams("municipality=SSS"), ["2025"]).code,
    "SSS",
  );
});
