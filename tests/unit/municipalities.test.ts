import test from "node:test";
import assert from "node:assert/strict";
import fixture from "../fixtures/statfin/municipalities-2020-2025.json";
import metadata from "../fixtures/statfin/metadata.json";
import map from "../../src/lib/statistics/municipalities-2026.json";
import { plan } from "../../src/lib/statistics/catalogue";
import { decode } from "../../src/lib/statistics/jsonstat";
import { change, growthBand } from "../../src/lib/statistics/dashboard";
void test("municipality coverage, national reconciliation and exact city samples", () => {
  const spec = plan(metadata, "municipalities"),
    decoded = decode(fixture, spec.years, spec.areas);
  assert.equal(map.areas.length, 308);
  assert.equal(new Set(map.areas.map((a) => a.code)).size, 308);
  assert.equal(decoded.rows.length, 1854);
  const rows = decoded.rows.map((r) => ({
    ...r,
    area: Object.fromEntries(JSON.parse(r.coordinate)).alue_23_20260101,
  }));
  for (const year of spec.years) {
    const slice = rows.filter((r) => r.period === year);
    assert.equal(
      slice
        .filter((r) => r.area !== "SSS")
        .reduce((n, r) => n + Number(r.value), 0),
      Number(slice.find((r) => r.area === "SSS")!.value),
    );
  }
  assert.equal(
    rows.find((r) => r.area === "KU837" && r.period === "2025")?.value,
    "263337",
  );
  assert.equal(
    rows.find((r) => r.area === "KU853" && r.period === "2025")?.value,
    "209633",
  );
  assert.throws(() => decode(fixture, spec.years, ["SSS"]));
  assert.ok(
    map.areas.every((a) => a.path.startsWith("M") && !a.path.includes("NaN")),
  );
});
void test("growth treats missing and zero denominators distinctly and uses signed bands", () => {
  assert.equal(change(null, "10"), null);
  assert.equal(change("5", null), null);
  assert.deepEqual(change("0", "0"), { absolute: 0, percent: null });
  assert.deepEqual(change("0", "10"), { absolute: -10, percent: -100 });
  assert.deepEqual(change("110", "100"), { absolute: 10, percent: 10 });
  assert.equal(growthBand(null), 0);
  assert.equal(growthBand(-2), 2);
  assert.equal(growthBand(0), 3);
  assert.equal(growthBand(2), 4);
});
