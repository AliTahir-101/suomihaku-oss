import {
  comparisonLanguageValue,
  comparisonShareChange,
} from "../../src/lib/statistics/comparison";
import {
  comparisonSelection,
  defaultComparisonLanguages,
} from "../../src/lib/statistics/comparison";
import test from "node:test";
import assert from "node:assert/strict";
import { area } from "../../src/lib/statistics/catalogue";
import {
  comparisonPercent,
  comparisonAreas,
  commonComparisonYears,
  comparisonValue,
  type ComparisonSnapshot,
} from "../../src/lib/statistics/comparison";
const snapshot: ComparisonSnapshot = {
  kind: "municipalities",
  versionId: "test",
  sourceMode: "fixture",
  classification: area,
  sourceUpdatedAt: "2026-01-01",
  retrievedAt: "2026-01-02",
  rows: [
    {
      areaCode: "KU091",
      period: "2024",
      measureCode: "vaerak-vaesto",
      value: "100",
      status: "observed",
    },
    {
      areaCode: "KU091",
      period: "2025",
      measureCode: "vaerak-vaesto",
      value: "110",
      status: "observed",
    },
  ],
};
void test("comparison accepts 2–4 unique known municipalities and rejects unbounded input", () => {
  const allowed = new Set(["KU091", "KU837", "KU049", "KU092"]);
  assert.deepEqual(comparisonAreas(undefined, allowed), ["KU091", "KU837"]);
  for (const value of [
    "KU091",
    "KU091,KU091",
    "KU091,SSS",
    "KU091,KU837,KU049,KU092,KU905",
  ])
    assert.equal(comparisonAreas(value, allowed), null);
});
void test("comparison refuses mixed boundary classifications and non-common years", () => {
  const source = {
    ...snapshot,
    rows: [...snapshot.rows, { ...snapshot.rows[0], areaCode: "KU837" }],
  };
  const all = [
    source,
    { ...source, kind: "age" as const },
    { ...source, kind: "language" as const },
  ];
  assert.deepEqual(commonComparisonYears(all, ["KU091", "KU837"]), ["2024"]);
  assert.deepEqual(
    commonComparisonYears(
      [source, { ...source, classification: "old" }, source],
      ["KU091"],
    ),
    [],
  );
});
void test("growth requires previous-year data, preserves zero and never substitutes missing", () => {
  assert.equal(
    comparisonValue(snapshot, "KU091", "2025", "growth").value,
    "10",
  );
  assert.equal(
    comparisonValue(snapshot, "KU091", "2024", "growth").value,
    null,
  );
  const missing = {
    ...snapshot,
    rows: snapshot.rows.map((r) => ({
      ...r,
      value: null,
      status: "suppressed",
    })),
  };
  assert.equal(
    comparisonValue(missing, "KU091", "2025", "vaerak-vaesto").status,
    "suppressed",
  );
  const zero = {
    ...snapshot,
    rows: snapshot.rows.map((r) => ({ ...r, value: "0" })),
  };
  assert.equal(
    comparisonValue(zero, "KU091", "2025", "vaerak-vaesto").value,
    "0",
  );
  assert.equal(comparisonValue(zero, "KU091", "2025", "growth").value, null);
});
void test("language share uses its own denominator and preliminary status propagates", () => {
  const lang = {
    ...snapshot,
    kind: "language" as const,
    rows: [
      ...snapshot.rows,
      {
        ...snapshot.rows[1],
        measureCode: "vaesto_kieli_fi",
        value: "55",
        status: "preliminary",
      },
    ],
  };
  assert.deepEqual(comparisonValue(lang, "KU091", "2025", "vaesto_kieli_fi"), {
    value: "50",
    status: "preliminary",
  });
  assert.equal(
    comparisonValue(
      {
        ...lang,
        rows: lang.rows.filter((r) => r.measureCode !== "vaerak-vaesto"),
      },
      "KU091",
      "2025",
      "vaesto_kieli_fi",
    ).value,
    null,
  );
});

void test("small nonzero percentages never display as zero", () => {
  assert.equal(comparisonPercent(0.002, "en"), "<0.1%");
  assert.equal(comparisonPercent(-0.002, "en"), ">-0.1%");
  assert.equal(comparisonPercent(0, "en"), "0.0%");
  assert.equal(comparisonPercent(0.002, "fi"), "<0,1%");
});

void test("net population change is an exact signed count, not arrivals", () => {
  assert.equal(
    comparisonValue(snapshot, "KU091", "2025", "net-change").value,
    "10",
  );
  const falling = {
    ...snapshot,
    rows: snapshot.rows.map((r) => ({
      ...r,
      value: r.period === "2025" ? "90" : "100",
    })),
  };
  assert.equal(
    comparisonValue(falling, "KU091", "2025", "net-change").value,
    "-10",
  );
  assert.equal(
    comparisonValue(falling, "KU091", "2024", "net-change").value,
    null,
  );
  const fromZero = {
    ...snapshot,
    rows: snapshot.rows.map((r) => ({
      ...r,
      value: r.period === "2025" ? "10" : "0",
    })),
  };
  assert.equal(
    comparisonValue(fromZero, "KU091", "2025", "net-change").value,
    "10",
  );
  assert.equal(
    comparisonValue(fromZero, "KU091", "2025", "growth").value,
    null,
  );
});

void test("comparison language selection defaults, explicit empty choice and limit", () => {
  const allowed = new Set(["fi", "sv", "en", "ru", "uk", "hi", "ur"]);
  assert.deepEqual(
    comparisonSelection(undefined, defaultComparisonLanguages, allowed, 5),
    ["fi", "sv", "en", "ru", "uk"],
  );
  assert.deepEqual(
    comparisonSelection("", defaultComparisonLanguages, allowed, 5),
    [],
  );
  assert.deepEqual(
    comparisonSelection("hi,ur", defaultComparisonLanguages, allowed, 5),
    ["hi", "ur"],
  );
  for (const invalid of ["fi,fi", "en,xx", "fi,sv,en,ru,uk,hi"])
    assert.equal(
      comparisonSelection(invalid, defaultComparisonLanguages, allowed, 5),
      null,
    );
});

void test("language share change uses each year's population and preserves missingness", () => {
  const rows = [
    {
      areaCode: "KU091",
      period: "2024",
      languageCode: "en",
      value: "10",
      status: "observed",
    },
    {
      areaCode: "KU091",
      period: "2024",
      languageCode: "SSS",
      value: "1000",
      status: "observed",
    },
    {
      areaCode: "KU091",
      period: "2025",
      languageCode: "en",
      value: "24",
      status: "observed",
    },
    {
      areaCode: "KU091",
      period: "2025",
      languageCode: "SSS",
      value: "2000",
      status: "observed",
    },
  ];
  const cell = comparisonLanguageValue(rows, "KU091", "2025", "en");
  assert.equal(cell.count, 24);
  assert.equal(cell.share, 1.2);
  assert.ok(Math.abs(cell.change! - 0.2) < 1e-10);
  assert.equal(
    comparisonLanguageValue(
      rows.filter((r) => r.period !== "2024"),
      "KU091",
      "2025",
      "en",
    ).change,
    null,
  );
  assert.equal(
    comparisonLanguageValue(
      rows.map((r) =>
        r.period === "2024" ? { ...r, value: null, status: "suppressed" } : r,
      ),
      "KU091",
      "2025",
      "en",
    ).change,
    null,
  );
  assert.equal(comparisonShareChange(0.002, "en"), "<+0.01");
});
