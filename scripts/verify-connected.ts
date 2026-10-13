// Historical standalone-explorer verification; not the current services-page acceptance gate.
// See docs/DEVELOPER_GUIDE.md before using this script.
// Run with: node --conditions=react-server --import tsx scripts/verify-connected.ts
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { loadLocalDatabase } from "./local-env";
import { readConnected } from "../src/lib/statistics/read-connected";
const queries: string[] = [];
const db = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: loadLocalDatabase().connectionString,
    max: 2,
    statement_timeout: 3000,
  }),
  log: [{ level: "query", emit: "event" }],
});
db.$on("query", (e) => queries.push(e.query));
try {
  const data = await readConnected(db, "fixture", "KU837", "Tampere", "en");
  assert.equal(
    data.comparisons?.["population:vaerak-vaesto"]?.["2025"]?.KU837,
    263337,
  );
  for (const metric of data.metrics)
    for (const row of metric.values) {
      assert.equal(
        data.comparisons?.[metric.id]?.[row.year]?.KU837 ?? null,
        row.value,
      );
    }
  const reads = queries.filter(
    (q) =>
      q.includes('FROM "public"."StatisticObservation"') &&
      q.includes('"value"'),
  );
  assert.equal(reads.length, 6);
  assert.ok(
    reads.every((q) => /LIMIT \$\d+/.test(q) && !q.includes('"metadata"')),
  );
  console.log(
    "PASS comparison values match published selected-area series; all six observation reads have SQL limits and narrow projections",
  );
} finally {
  await db.$disconnect();
}
