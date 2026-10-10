import test from "node:test";
import assert from "node:assert/strict";
import ageFixture from "../fixtures/statfin/age-2020-2025.json";
import languageFixture from "../fixtures/statfin/language-2020-2025.json";
import metadata from "../fixtures/statfin/metadata.json";
import { plan, area, measure, time } from "../../src/lib/statistics/catalogue";
import { decode } from "../../src/lib/statistics/jsonstat";
import { parseStatFin } from "../../src/lib/statistics/parse";
import { validateDemographics } from "../../src/lib/statistics/demographic-validation";
import {
  demographicShare,
  demographicValue,
  shareBand,
  type DemographicSnapshot,
} from "../../src/lib/statistics/demographics";
import { measureCodes } from "../../src/lib/statistics/indicators";
function read(
  kind: "age" | "language",
  input: unknown = kind === "age" ? ageFixture : languageFixture,
) {
  const p = plan(metadata, kind);
  return decode(input, p.years, p.areas, p.measures);
}
function cells(values: Array<string | null>, kind: "age" | "language") {
  return values.map((value, i) => ({
    coordinate: JSON.stringify([
      [area, "SSS"],
      [measure, measureCodes(kind)[i]],
      [time, "2025"],
    ]),
    period: "2025",
    value,
  }));
}
void test("official demographic slices retain exact values and reconcile", () => {
  const age = read("age"),
    language = read("language");
  assert.equal(age.rows.length, 5562);
  assert.equal(language.rows.length, 9270);
  validateDemographics(age.rows, "age");
  validateDemographics(language.rows, "language");
  const national = age.rows.filter(
    (r) =>
      r.period === "2025" &&
      Object.fromEntries(JSON.parse(r.coordinate))[area] === "SSS",
  );
  assert.deepEqual(
    national.map((r) => r.value),
    ["14.3", "61.9", "23.8"],
  );
  const other = language.rows.find(
    (r) =>
      r.period === "2024" &&
      Object.fromEntries(JSON.parse(r.coordinate))[area] === "SSS" &&
      Object.fromEntries(JSON.parse(r.coordinate))[measure] ===
        "vaesto_kieli_ulk",
  );
  assert.equal(other?.value, "610148");
});
void test("JSON source tokens preserve precision and malformed percentages fail closed", () => {
  const parsed = parseStatFin(
    '{"class":"dataset","size":[3],"value":[13.1,13.100000000000001,null]}',
  ) as { size: number[]; value: unknown[] };
  assert.deepEqual(parsed.size, [3]);
  assert.deepEqual(parsed.value, ["13.1", "13.100000000000001", null]);
  for (const value of ["13.100000000000001", "100.1", "-0.1", 13.1, "1e1"]) {
    assert.throws(
      () =>
        read("age", {
          ...ageFixture,
          value: [value, ...ageFixture.value.slice(1)],
        }),
      /VALUE_INVALID/,
    );
  }
  for (const value of ["0", "100"]) {
    assert.equal(
      read("age", {
        ...ageFixture,
        value: [value, ...ageFixture.value.slice(1)],
      }).rows[0].value,
      value + ".0",
    );
  }
  const missing = read("age", {
    ...ageFixture,
    value: [null, ...ageFixture.value.slice(1)],
  });
  assert.equal(missing.rows[0].value, null);
  assert.equal(missing.rows[0].status, "missing");
  assert.throws(
    () => read("age", { ...ageFixture, status: { "0": ":" } }),
    /STATUS_UNKNOWN/,
  );
  const changed = structuredClone(ageFixture);
  changed.dimension.contentscode.category.unit.vaesto_alle15_p.decimals = 0;
  assert.throws(() => read("age", changed), /UNIT_CHANGED/);
});
void test("rounding tolerance is bounded and language totals cannot be fabricated", () => {
  for (const values of [
    ["10.0", "60.0", "29.9"],
    ["10.0", "60.0", "30.1"],
  ])
    validateDemographics(cells(values, "age"), "age");
  for (const values of [
    ["10.0", "60.0", "29.8"],
    ["10.0", "60.0", "30.2"],
  ])
    assert.throws(
      () => validateDemographics(cells(values, "age"), "age"),
      /GROUP_TOTAL_INVALID/,
    );
  validateDemographics(cells(["10.0", null, "30.0"], "age"), "age");
  validateDemographics(
    cells(["100", "80", "10", "0", "10"], "language"),
    "language",
  );
  assert.throws(
    () =>
      validateDemographics(
        cells(["100", "80", "10", "0", "11"], "language"),
        "language",
      ),
    /GROUP_TOTAL_INVALID/,
  );
  validateDemographics(
    cells(["100", "80", null, "0", "10"], "language"),
    "language",
  );
});
void test("shares require matching year, area and same-snapshot nonzero denominator", () => {
  const snapshot: DemographicSnapshot = {
    kind: "language",
    versionId: "one",
    sourceMode: "fixture",
    sourceUpdatedAt: "",
    retrievedAt: "",
    lastCheckedAt: null,
    years: ["2025"],
    areas: { KU091: { "vaerak-vaesto": ["100"], vaesto_kieli_ulk: ["13"] } },
  };
  assert.equal(
    demographicShare(snapshot, "KU091", "2025", "vaesto_kieli_ulk"),
    13,
  );
  assert.equal(
    demographicShare(snapshot, "KU091", "2024", "vaesto_kieli_ulk"),
    null,
  );
  assert.equal(
    demographicShare(snapshot, "KU837", "2025", "vaesto_kieli_ulk"),
    null,
  );
  assert.equal(
    demographicValue(null, "KU091", "2025", "vaesto_kieli_ulk"),
    null,
  );
  snapshot.areas.KU091["vaerak-vaesto"] = ["0"];
  assert.equal(
    demographicShare(snapshot, "KU091", "2025", "vaesto_kieli_ulk"),
    null,
  );
  assert.equal(shareBand(null, [10, 20, 30]), 0);
  assert.equal(shareBand(0, [10, 20, 30]), 1);
  assert.equal(shareBand(20, [10, 20, 30]), 3);
});
