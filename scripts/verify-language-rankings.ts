import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { Client } from "pg";
import { loadLocalDatabase } from "./local-env";
import {
  rankedLanguages,
  type LanguageSnapshot,
} from "../src/lib/statistics/languages";
const db = new Client({
  connectionString: loadLocalDatabase().connectionString,
});
await db.connect();
try {
  const {
    rows: [v],
  } = await db.query(
    `SELECT v.* FROM "StatisticVersion" v JOIN "StatisticDataset" d ON d."currentVersionId"=v.id WHERE d.key='languages-municipalities-2026'`,
  );
  assert.equal(v.metadata.completeClassification, true);
  const vars = v.metadata.metadata.variables;
  const codes = vars.find(
    (v: { code: string }) => v.code === "kieli_15_20180102",
  ).values as string[];
  const { rows } = await db.query(
    `SELECT "areaCode",period,"languageCode",value::text,status FROM "StatisticObservation" WHERE "versionId"=$1 ORDER BY "areaCode",period,"languageCode"`,
    [v.id],
  );
  const years = [...new Set(rows.map((r) => r.period))].sort() as string[];
  const cells: LanguageSnapshot["cells"] = {};
  for (const r of rows) {
    const area = cells[r.areaCode] ?? (cells[r.areaCode] = {});
    const language =
      area[r.languageCode] ??
      (area[r.languageCode] = years.map(() => [null, "missing"]));
    language[years.indexOf(r.period)] = [r.value, r.status];
    if (r.value !== null)
      assert.ok(Number.isSafeInteger(Number(r.value)) && Number(r.value) >= 0);
  }
  const snapshot = { years, cells } as LanguageSnapshot;
  assert.equal(
    rows.length,
    Object.keys(cells).length * years.length * codes.length,
  );
  const sql = await db.query(
    `SELECT * FROM (SELECT "areaCode",period,"languageCode",row_number() OVER(PARTITION BY "areaCode",period ORDER BY value DESC,"languageCode" COLLATE "C") AS rank FROM "StatisticObservation" WHERE "versionId"=$1 AND "languageCode" ~ '^[a-z]{2,3}$' AND status='observed' AND value>0) ranked WHERE rank<=15`,
    [v.id],
  );
  const expected = new Map<string, string[]>();
  for (const r of sql.rows) {
    const key = r.areaCode + ":" + r.period;
    const list = expected.get(key) ?? [];
    list[Number(r.rank) - 1] = r.languageCode;
    expected.set(key, list);
  }
  for (const area of Object.keys(cells))
    for (const year of years) {
      assert.equal(Object.keys(cells[area]).length, codes.length);
      const top = rankedLanguages(snapshot, area, year);
      assert.deepEqual(
        top.slice(0, 15).map((l) => l.code),
        expected.get(area + ":" + year) ?? [],
      );
      assert.ok(top.every((l) => l.value > 0 && l.value <= 100));
      assert.ok(top.reduce((sum, l) => sum + l.value, 0) <= 100.000001);
    }
  const report = {
    versionId: v.id,
    hash: v.contentHash,
    cells: rows.length,
    areas: Object.keys(cells).length,
    years,
    categories: codes.length,
    namedLanguages: codes.filter((c) => /^[a-z]{2,3}$/.test(c)).length,
    rankingsChecked: Object.keys(cells).length * years.length,
    passed: true,
    helsinki2025: rankedLanguages(snapshot, "KU091", "2025").slice(0, 15),
  };
  await writeFile(
    ".git/language-rankings-verification.json",
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report));
} finally {
  await db.end();
}
