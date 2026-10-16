import { decodeSafety } from "../../src/lib/statistics/safety-import";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseStatFin } from "../../src/lib/statistics/parse";
import { type SafetyScope } from "../../src/lib/statistics/safety";
import {
  object,
  strings,
  area,
  measure,
} from "../../src/lib/statistics/catalogue";
import { orderedIndex } from "../../src/lib/statistics/jsonstat";
const sample = (name: string) =>
  object(
    parseStatFin(
      readFileSync(
        new URL(`../fixtures/statfin/safety/${name}.json`, import.meta.url),
        "utf8",
      ).replace(/^\uFEFF/, ""),
    ),
  );
function expected(d: Record<string, unknown>) {
  return Object.fromEntries(
    strings(d.id).map((id) => [
      id,
      orderedIndex(object(object(object(d.dimension)[id]).category).index),
    ]),
  );
}
const decode = (d: Record<string, unknown>, scope: SafetyScope) =>
  decodeSafety(d, scope, expected(d));
void test("official crime rates and accident counts remain exact; 2025 accidents preliminary", () => {
  const c = decode(sample("crime"), "crime"),
    r = decode(sample("road"), "road-accidents");
  const value = (rows: typeof c.rows, year: string, metric: string) =>
    rows.find((r) => {
      const d = Object.fromEntries(JSON.parse(r.coordinate));
      return d[area] === "KU091" && d[measure] === metric && r.period === year;
    });
  assert.equal(value(c.rows, "2025", "crime-theft-count")?.value, "37196");
  assert.equal(value(r.rows, "2025", "road-accidents")?.value, "258");
  assert.equal(value(r.rows, "2025", "road-deaths")?.value, "4");
  assert.equal(value(r.rows, "2025", "road-deaths")?.status, "preliminary");
  assert.equal(value(r.rows, "2024", "road-deaths")?.status, "observed");
  assert.equal(new Set(c.rows.map((r) => r.coordinate)).size, c.rows.length);
  assert.ok(r.rows.every((r) => !r.coordinate.includes("serious")));
});
void test("missing and suppressed values do not become zero; unknown flags and units fail closed", () => {
  const d = sample("crime");
  const values = d.value as Record<string, unknown>;
  values["0"] = null;
  d.status = { "0": "..." };
  assert.equal(
    decode(d, "crime").rows.filter(
      (r) => r.status === "suppressed" && r.value === null,
    ).length,
    1,
  );
  d.status = { "0": "unexpected" };
  assert.throws(() => decode(d, "crime"), /STATUS_UNKNOWN/);
  delete d.status;
  const units = object(
    object(object(object(d.dimension).contentscode).category).unit,
  );
  object(units.rik_1000).decimals = 0;
  assert.throws(() => decode(d, "crime"), /UNIT_CHANGED/);
});
void test("reject missing cells, wrong classifications and negative counts", () => {
  const d = sample("road"),
    e = expected(d);
  e.alue_23_20260101 = ["KU049"];
  assert.throws(
    () => decodeSafety(d, "road-accidents", e),
    /COORDINATE_MISMATCH/,
  );
  (d.value as Record<string, unknown>)["0"] = "-1";
  assert.throws(() => decode(d, "road-accidents"), /VALUE_INVALID/);
  (d.value as Record<string, unknown>)["0"] = "0";
  assert.ok(
    decode(d, "road-accidents").rows.some(
      (r) => r.value === "0" && r.status === "observed",
    ),
  );
  d.value = [];
  assert.throws(() => decode(d, "road-accidents"), /CELL_COUNT/);
});
