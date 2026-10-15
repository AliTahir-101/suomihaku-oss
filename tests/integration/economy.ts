import { queueJob, runJobTick } from "../../src/lib/jobs";
import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import { importPopulation } from "../../src/lib/statistics/import";
import {
  economyScopes,
  economyJob,
  economyKey,
  economyFixture,
} from "../../src/lib/statistics/economy";
import { readEconomy } from "../../src/lib/statistics/read-economy";
export async function verifyEconomy(db: PrismaClient) {
  for (const scope of economyScopes) {
    const first = await importPopulation(db, { mode: "fixture", scope });
    assert.equal(first.published, true);
    const repeat = await importPopulation(db, { mode: "fixture", scope });
    assert.equal(repeat.versionId, first.versionId);
    assert.equal(repeat.published, false);
    await assert.rejects(
      importPopulation(db, {
        mode: "fixture",
        scope,
        read: async (q) => {
          if (q) throw Error("SOURCE_HTTP");
          return economyFixture(scope)();
        },
      }),
    );
    assert.equal(
      (
        await db.statisticDataset.findUniqueOrThrow({
          where: { key: economyKey(scope, "fixture") },
        })
      ).currentVersionId,
      first.versionId,
    );
  }
  for (const scope of economyScopes) {
    const key = economyJob(scope);
    const schedule = await db.jobSchedule.findUniqueOrThrow({ where: { key } });
    assert.equal(schedule.enabled, false);
    assert.equal(schedule.intervalHours, 720);
    const id = await queueJob(db, "test-admin", false, key, "fixture");
    await runJobTick(db);
    assert.equal(
      (await db.jobRun.findUniqueOrThrow({ where: { id: id! } })).status,
      "succeeded",
    );
  }
  const result = await readEconomy(db, "fixture", ["KU091", "KU049"]);
  assert.equal(result.length, 3);
  assert.ok(result[0]!.rows.length > 0);
  assert.ok(result[1]!.rows.every((r) => r.areaCode === "KU091"));
  assert.ok(result[2]!.rows.every((r) => r.areaCode === "KU091"));
  console.log(
    "Employment and housing publication, repeat no-op, failure preservation and bounded reads passed",
  );
}
