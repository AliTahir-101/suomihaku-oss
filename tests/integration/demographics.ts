import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import { importPopulation } from "../../src/lib/statistics/import";
import { queueJob, runJobTick } from "../../src/lib/jobs";
import { datasetKey } from "../../src/lib/statistics/catalogue";
import { demographicJobs } from "../../src/lib/statistics/indicators";
import metadata from "../fixtures/statfin/metadata.json";
import age from "../fixtures/statfin/age-2020-2025.json";
export async function verifyDemographics(db: PrismaClient) {
  for (const scope of ["age", "language"] as const) {
    const first = await importPopulation(db, { mode: "fixture", scope });
    assert.equal(first.cells, scope === "age" ? 5562 : 9270);
    const repeat = await importPopulation(db, { mode: "fixture", scope });
    assert.equal(repeat.published, false);
    assert.equal(repeat.versionId, first.versionId);
    assert.equal(
      await db.statisticObservation.count({
        where: { versionId: first.versionId! },
      }),
      first.cells,
    );
    if (scope === "age") {
      const sample = await db.statisticObservation.findUniqueOrThrow({
        where: {
          versionId_areaCode_measureCode_languageCode_countryCode_ageCode_period:
            {
              countryCode: "SSS",
              ageCode: "SSS",
              versionId: first.versionId!,
              areaCode: "SSS",
              measureCode: "vaesto_alle15_p",
              languageCode: "SSS",
              period: "2025",
            },
        },
      });
      assert.equal(sample.value?.toString(), "14.3");
      const revised = structuredClone(age);
      // Preserve the group total while correcting two measures in the same area/year.
      revised.value[0] = (Number(revised.value[0]) + 0.1).toFixed(1);
      revised.value[6] = (Number(revised.value[6]) - 0.1).toFixed(1);
      const revision = await importPopulation(db, {
        mode: "fixture",
        scope,
        read: async (q) => (q ? revised : metadata),
      });
      assert.notEqual(revision.versionId, first.versionId);
      assert.equal(
        await db.statisticObservation.count({
          where: { versionId: first.versionId! },
        }),
        5562,
      );
      const bad = { ...age, value: ["0.0", ...age.value.slice(1)] };
      await assert.rejects(
        importPopulation(db, {
          mode: "fixture",
          scope,
          read: async (q) => (q ? bad : metadata),
        }),
        /GROUP_TOTAL_INVALID/,
      );
      assert.equal(
        (
          await db.statisticDataset.findUniqueOrThrow({
            where: { key: datasetKey("fixture", scope) },
          })
        ).currentVersionId,
        revision.versionId,
      );
      const live = await importPopulation(db, {
        mode: "live",
        scope,
        read: async (q) => (q ? age : metadata),
      });
      assert.notEqual(live.versionId, first.versionId);
    }
    const schedule = await db.jobSchedule.findUniqueOrThrow({
      where: { key: demographicJobs[scope] },
    });
    assert.equal(schedule.enabled, false);
    const id = await queueJob(
      db,
      "test-admin",
      false,
      demographicJobs[scope],
      "fixture",
    );
    await assert.rejects(
      queueJob(db, "test-admin", false, demographicJobs[scope], "live"),
      /different source mode/,
    );
    await runJobTick(db);
    assert.equal(
      (await db.jobRun.findUniqueOrThrow({ where: { id: id! } })).status,
      "succeeded",
    );
  }
  console.log(
    "PASS age and language exact storage, repeat no-op, revisions, failed publication preservation, mode isolation and admin job dispatch",
  );
}
