import { datasetKey } from "../../src/lib/statistics/catalogue";
import { readAdminStatistics } from "../../src/lib/statistics/admin-summary";
import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import { importPtv } from "../../src/lib/ptv/import";
import { ptvJob, ptvKey } from "../../src/lib/ptv/contract";
import { importPopulation } from "../../src/lib/statistics/import";
import { languageJob } from "../../src/lib/statistics/languages";
import { queueJob, runJobTick } from "../../src/lib/jobs";
import fixture from "../fixtures/ptv/services.json";
export async function verifyDirectoryLanguages(db: PrismaClient) {
  const first = await importPtv(db, { mode: "fixture" });
  assert.equal(first.count, 3);
  assert.equal((await importPtv(db, { mode: "fixture" })).published, false);
  assert.equal(
    await db.serviceRecord.count({ where: { versionId: first.versionId! } }),
    3,
  );
  const revised = structuredClone(fixture);
  revised.items[0].languageVersions.en.name += " revised";
  let calls = 0;
  await assert.rejects(
    importPtv(db, {
      mode: "fixture",
      read: async () => (++calls === 1 ? fixture : revised),
    }),
    /PTV_CHANGED_DURING_RUN/,
  );
  const duplicate = structuredClone(fixture);
  duplicate.items[1] = duplicate.items[0];
  await assert.rejects(
    importPtv(db, { mode: "fixture", read: async () => duplicate }),
    /PTV_DUPLICATE_OR_MISSING/,
  );
  await assert.rejects(
    importPtv(db, {
      mode: "fixture",
      job: { id: "nonexistent", claim: "stale" },
    }),
    /PTV_JOB_LEASE_LOST/,
  );
  const dry = await importPtv(db, {
    mode: "fixture",
    dryRun: true,
    read: async () => revised,
  });
  assert.equal(dry.published, false);
  assert.equal(
    (
      await db.serviceCatalogue.findUniqueOrThrow({
        where: { key: ptvKey("fixture") },
      })
    ).currentVersionId,
    first.versionId,
  );
  const revision = await importPtv(db, {
    mode: "fixture",
    read: async () => revised,
  });
  assert.notEqual(revision.versionId, first.versionId);
  const fewer = { ...fixture, totalItems: 2, items: fixture.items.slice(0, 2) };
  await assert.rejects(
    importPtv(db, { mode: "fixture", read: async () => fewer }),
    /PTV_REMOVAL_REVIEW/,
  );
  const languages = await importPopulation(db, {
    mode: "fixture",
    scope: "languages",
  });
  assert.equal(languages.cells, 31518);
  assert.equal(
    (await importPopulation(db, { mode: "fixture", scope: "languages" }))
      .published,
    false,
  );
  const rows = await db.statisticObservation.findMany({
    where: {
      versionId: languages.versionId!,
      areaCode: "SSS",
      period: "2025",
      languageCode: "ur",
    },
  });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].value?.toString(), "9512");
  assert.ok(
    (await db.statisticObservation.count({
      where: {
        versionId: languages.versionId!,
        status: "suppressed",
        value: null,
      },
    })) > 0,
  );
  for (const key of [ptvJob, languageJob]) {
    assert.equal(
      (await db.jobSchedule.findUniqueOrThrow({ where: { key } })).enabled,
      false,
    );
    const id = await queueJob(db, "test-admin", false, key, "fixture");
    await assert.rejects(
      queueJob(db, "test-admin", false, key, "live"),
      /different source mode/,
    );
    await runJobTick(db);
    const completed = await db.jobRun.findUniqueOrThrow({ where: { id: id! } });
    assert.equal(
      completed.status,
      "succeeded",
      key + ": " + completed.errorCode,
    );
  }
  const adminSnapshots = await readAdminStatistics(db);
  const languagePreview = adminSnapshots.find(
    (d) => d.key === datasetKey("fixture", "languages"),
  );
  assert.ok(languagePreview?.currentVersion);
  assert.equal(languagePreview.currentVersion.observations.length, 24);
  assert.ok(
    adminSnapshots.every(
      (d) => (d.currentVersion?.observations.length ?? 0) <= 24,
    ),
  );
  console.log(
    "PASS PTV atomic publication, revisions, deletion guard, stale claim, mode-aware dispatch and exact named-language storage",
  );
}
