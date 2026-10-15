import test from "node:test";
import assert from "node:assert/strict";
import {
  comparisonCsv,
  economyExport,
  peopleExport,
  type ExportRow,
} from "../../src/lib/statistics/comparison-export";
import {
  readSavedComparisons,
  safeComparisonQuery,
} from "../../src/lib/statistics/saved-comparisons";

void test("saved filters reject arbitrary destinations, oversized values and malformed storage", () => {
  assert.equal(
    safeComparisonQuery("areas=KU091,KU837&next=https://evil.test"),
    null,
  );
  assert.equal(safeComparisonQuery("areas=KU091,KU091"), null);
  assert.equal(safeComparisonQuery("areas=KU091,KU837&rooms=9"), null);
  assert.equal(
    safeComparisonQuery("areas=KU091,KU837&year=2024&year=2025"),
    null,
  );
  assert.deepEqual(readSavedComparisons("broken"), []);
  assert.deepEqual(readSavedComparisons("x".repeat(24001)), []);
  const query = safeComparisonQuery(
    "areas=KU091,KU837&languages=&measures=&quarter=2026Q2&rooms=2&employment=tyokay-tyottomyysaste",
  );
  assert.ok(query?.includes("quarter=2026Q2"));
  assert.equal(
    readSavedComparisons(
      JSON.stringify([{ name: "My places", query, savedAt: "2026-10-15" }]),
    ).length,
    1,
  );
  assert.equal(
    readSavedComparisons(
      JSON.stringify(
        Array(11).fill({ name: "X", query, savedAt: "2026-10-15" }),
      ),
    ).length,
    0,
  );
});

void test("CSV preserves numbers, escapes text and neutralizes spreadsheet formulas", () => {
  const row: ExportRow = {
    section: "test",
    municipality_code: "KU091",
    municipality: '=HYPERLINK("bad")',
    period: "2025",
    measure: "growth",
    value: "-0.123456789",
    unit: "percent",
    status: "derived",
    classification: "2026",
    source: "https://stat.fi",
    source_updated: "2026-01-01",
    snapshot: "v1",
    data_mode: "fixture",
    note: "line one\nline two, with comma",
  };
  const csv = comparisonCsv([
    row,
    { ...row, value: null, status: "suppressed" },
  ]);
  assert.ok(csv.startsWith("\uFEFF"));
  assert.ok(csv.includes('"\'=HYPERLINK(""bad"")"'));
  assert.ok(csv.includes('"-0.123456789"'));
  assert.ok(csv.includes('"","percent","suppressed"'));
  assert.ok(csv.includes('"line one\nline two, with comma"'));
  assert.throws(() => comparisonCsv(Array(2001).fill(row)), /EXPORT_LIMIT/);
});

void test("exports only selected measures, expands population change and retains missing values", () => {
  const rows = peopleExport({
    codes: ["KU091"],
    names: { KU091: "Helsinki" },
    year: "2025",
    measures: ["vaerak-vaesto"],
    languages: ["fi"],
    snapshots: [],
    languageRows: [],
    languageSource: null,
    ready: false,
    services: null,
  });
  assert.equal(rows.length, 7);
  assert.equal(
    rows.some((r) => r.measure === "vaesto_alle15_p"),
    false,
  );
  assert.ok(rows.every((r) => r.value === null));
  assert.ok(rows.some((r) => r.measure === "growth"));
});

void test("economy export retains full selected trend, exact rent precision and absent municipality coverage", () => {
  const rows = economyExport(
    [
      {
        scope: "employment",
        mode: "fixture",
        versionId: "e1",
        updated: "2026-01-01",
        periods: ["2023", "2024"],
        rows: [
          {
            areaCode: "KU091",
            period: "2024",
            measureCode: "tyokay-tyottomyysaste",
            value: "8.1",
            status: "observed",
          },
        ],
      },
      {
        scope: "rents",
        mode: "fixture",
        versionId: "r1",
        updated: "2026-07-01",
        periods: ["2026Q2"],
        rows: [
          {
            areaCode: "KU091",
            period: "2026Q2",
            measureCode: "asvu_keskineliovuokra:rooms-2",
            value: "20.12",
            status: "observed",
          },
        ],
      },
    ],
    ["KU091", "KU049"],
    { KU091: "Helsinki", KU049: "Espoo" },
    "tyokay-tyottomyysaste",
    "2",
    "2026Q2",
  );
  assert.equal(
    rows.filter(
      (r) =>
        r.section === "employment" && !r.measure.endsWith(":annual_change"),
    ).length,
    4,
  );
  assert.equal(
    rows.find((r) => r.section === "rents" && r.municipality_code === "KU091")
      ?.value,
    "20.12",
  );
  assert.equal(
    rows.find((r) => r.section === "rents" && r.municipality_code === "KU049")
      ?.status,
    "not_published",
  );
  assert.ok(
    rows
      .filter((r) => r.section === "rent-distribution")
      .every((r) => r.value === null && r.status === "not_imported"),
  );
  assert.ok(rows.every((r) => !r.measure.includes("rooms-1")));
});
