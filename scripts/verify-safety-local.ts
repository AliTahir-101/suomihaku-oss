import { readFileSync } from "node:fs";
import { parseStatFin } from "../src/lib/statistics/parse";
import { decodeSafety } from "../src/lib/statistics/safety-import";
import {
  object,
  strings,
  area,
  measure,
} from "../src/lib/statistics/catalogue";
import { orderedIndex } from "../src/lib/statistics/jsonstat";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { loadLocalDatabase } from "./local-env";
import { importPopulation } from "../src/lib/statistics/import";
import { readSafety, safetyExport } from "../src/lib/statistics/read-safety";
import { safetyMetrics, safetyKey } from "../src/lib/statistics/safety";
const target = loadLocalDatabase(),
  queries: string[] = [];
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: target.connectionString, max: 2 }),
  log: [{ emit: "event", level: "query" }],
});
db.$on("query", (e) => queries.push(e.query));
try {
  const key = safetyKey("crime"),
    before = await db.statisticDataset.findUniqueOrThrow({ where: { key } });
  await assert.rejects(
    importPopulation(db, {
      scope: "crime",
      mode: "live",
      read: async () => ({ invalid: true }),
    }),
    /SCHEMA_CHANGED/,
  );
  assert.equal(
    (await db.statisticDataset.findUniqueOrThrow({ where: { key } }))
      .currentVersionId,
    before.currentVersionId,
  );
  queries.length = 0;
  const data = await readSafety(
    db,
    ["KU091", "KU837", "KU049", "KU766"],
    "2025",
    safetyMetrics.map((m) => m.code),
  );
  const observations = queries.filter((q) =>
    q.includes('FROM "public"."StatisticObservation"'),
  );
  assert.equal(observations.length, 2);
  assert.ok(
    observations.every((q) => q.includes("LIMIT") && q.includes('"period"')),
  );
  assert.equal(
    safetyExport(data, ["KU766"], {}, "2025", ["road-accidents"])[0].value,
    null,
  );
  const count = queries.length;
  assert.deepEqual(await readSafety(db, ["KU091", "KU837"], "2025", []), []);
  assert.equal(queries.length, count);
  let validatedCells = 0;
  for (const scope of ["crime", "road-accidents"] as const) {
    const d = object(
      parseStatFin(
        readFileSync(
          new URL(
            `../tests/fixtures/statfin/safety/${scope === "crime" ? "crime" : "road"}.json`,
            import.meta.url,
          ),
          "utf8",
        ).replace(/^\uFEFF/, ""),
      ),
    );
    const expected = Object.fromEntries(
      strings(d.id).map((id) => [
        id,
        orderedIndex(object(object(object(d.dimension)[id]).category).index),
      ]),
    );
    const decoded = decodeSafety(d, scope, expected);
    const version = await db.statisticDataset.findUniqueOrThrow({
      where: { key: safetyKey(scope) },
    });
    const saved = await db.statisticObservation.findMany({
      where: {
        versionId: version.currentVersionId!,
        areaCode: { in: ["KU091", "KU837"] },
        period: { in: ["2024", "2025"] },
      },
      take: 45,
    });
    assert.equal(saved.length, decoded.rows.length);
    for (const r of decoded.rows) {
      const c = Object.fromEntries(JSON.parse(r.coordinate));
      const found = saved.find(
        (v) =>
          v.period === r.period &&
          v.areaCode === c[area] &&
          v.measureCode === c[measure],
      );
      assert.ok(found);
      assert.equal(found.value?.toString() ?? null, r.value);
      assert.equal(found.status, r.status);
      validatedCells++;
    }
  }
  const size = await db.$queryRaw<
    Array<{ bytes: bigint; rows: bigint }>
  >`SELECT COALESCE(SUM(pg_column_size(o)),0)::bigint AS bytes, COUNT(*)::bigint AS rows FROM "StatisticObservation" o JOIN "StatisticVersion" v ON o."versionId"=v.id WHERE v."datasetKey" IN ('safety-preview-crime-live','safety-preview-road-accidents-live')`;
  console.log(
    JSON.stringify({
      passed: true,
      validatedCells,
      lastGoodPreserved: true,
      boundedQueries: observations.length,
      rows: String(size[0].rows),
      observationPayloadBytes: String(size[0].bytes),
    }),
  );
} finally {
  await db.$disconnect();
}
