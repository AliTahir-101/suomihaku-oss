import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import { readWeatherComparison } from "../../src/lib/weather/read-comparison";
export async function verifyWeatherComparison(
  db: PrismaClient,
  queries: string[],
) {
  const id = "comparison-weather-test";
  await db.weatherHistoryBuild.create({
    data: { id, start: "2025-01-01", end: "2025-12-31", metadata: {} },
  });
  await db.appMetadata.create({
    data: { key: "weather-history-local", value: id },
  });
  for (const [stationId, region] of [
    ["100011", "Helsinki"],
    ["100012", "Helsinki"],
    ["100013", "Espoo"],
    ["100014", "Helsinki"],
  ]) {
    await db.weatherHistoryStation.create({
      data: {
        buildId: id,
        stationId,
        name: stationId,
        region,
        latitude: 60,
        longitude: 25,
        periods: [
          {
            start: "2025-01-01",
            end: "2025-12-31",
            region,
            latitude: stationId === "100014" ? 61 : 60,
            longitude: 25,
          },
        ],
      },
    });
    await db.weatherHistoryDay.createMany({
      data: Array.from({ length: stationId === "100012" ? 1 : 3 }, (_, i) => ({
        buildId: id,
        stationId,
        day: "2025-01-0" + (i + 1),
        mean: stationId === "100013" ? null : 10 + i,
        rain: i === 0 ? -1 : i === 1 ? 0 : null,
        snow: i === 0 ? -1 : null,
      })),
    });
  }
  const begin = queries.length;
  const result = await readWeatherComparison(
    db,
    ["KU091", "KU049", "KU837"],
    "2025",
  );
  assert.equal(result?.rows.length, 2);
  const h = result!.rows.find((r) => r.region === "Helsinki")!;
  assert.equal(h.stationId, "100011"); // better coverage; relocated station excluded
  assert.equal(h.mean, 11);
  assert.equal(h.temperatureDays, 3);
  assert.equal(h.rain, 0);
  assert.equal(h.rainDays, 2);
  assert.equal(h.traceDays, 1);
  assert.equal(h.minimumDays, 0);
  assert.equal(h.maximumDays, 0);
  assert.equal(result!.rows.find((r) => r.region === "Espoo")!.mean, null);
  assert.ok(!result!.rows.some((r) => r.region === "Tampere"));
  assert.ok(
    queries.slice(begin).some((q) => q.includes("LIMIT 9")),
    "SQL output budget",
  );
  await db.weatherHistoryDay.update({
    where: {
      buildId_stationId_day: {
        buildId: id,
        stationId: "100011",
        day: "2025-01-01",
      },
    },
    data: { mean: 4 },
  });
  await db.appMetadata.update({
    where: { key: "weather-history-local" },
    data: { updatedAt: new Date() },
  });
  assert.equal(
    (await readWeatherComparison(db, ["KU091", "KU049"], "2025"))!.rows.find(
      (r) => r.region === "Helsinki",
    )!.mean,
    9,
  );
  assert.equal(
    await readWeatherComparison(db, ["KU091", "KU049"], "2024"),
    null,
  );
  await assert.rejects(readWeatherComparison(db, ["KU091", "KU091"], "2025"));
  await db.appMetadata.delete({ where: { key: "weather-history-local" } });
  console.log(
    "PASS weather comparison coverage, stable station, missing data, sentinels, correction and SQL budget",
  );
}
