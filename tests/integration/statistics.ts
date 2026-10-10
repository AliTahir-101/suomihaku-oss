import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import { importPopulation } from "../../src/lib/statistics/import";
import { importJob } from "../../src/lib/statistics/catalogue";
import { queueJob, runJobTick } from "../../src/lib/jobs";
import metadata from "../fixtures/statfin/metadata.json";
import fixture from "../fixtures/statfin/population-2020-2025.json";
export async function verifyStatistics(db: PrismaClient) {
  const first = await importPopulation(db, { mode: "fixture" });
  assert.equal(first.published, true);
  const repeat = await importPopulation(db, { mode: "fixture" });
  assert.equal(repeat.published, false);
  assert.equal(repeat.versionId, first.versionId);
  const rows = await db.statisticObservation.findMany({
    where: { versionId: first.versionId! },
    orderBy: { period: "asc" },
  });
  assert.deepEqual(
    rows.map((r) => r.value?.toString()),
    fixture.value.map(String),
  );
  const revised = { ...fixture, value: [5533794, ...fixture.value.slice(1)] };
  const revision = await importPopulation(db, {
    mode: "fixture",
    read: async (q) => (q ? revised : metadata),
  });
  assert.equal(revision.published, true);
  assert.notEqual(revision.versionId, first.versionId);
  const current = async () =>
    (
      await db.statisticDataset.findUniqueOrThrow({
        where: { key: "population-fi-fixture" },
      })
    ).currentVersionId;
  await assert.rejects(
    importPopulation(db, {
      mode: "fixture",
      read: async (q) => {
        if (q) throw new Error("simulated outage");
        return metadata;
      },
    }),
  );
  assert.equal(await current(), revision.versionId);
  await assert.rejects(
    importPopulation(db, {
      mode: "fixture",
      read: async (q) => {
        if (q) {
          await db.providerLease.update({
            where: { key: "statfin" },
            data: {
              token: "new-owner",
              expiresAt: new Date(Date.now() + 1000),
            },
          });
          return fixture;
        }
        return metadata;
      },
    }),
  );
  assert.equal(
    await current(),
    revision.versionId,
    "lost lease cannot replace published data",
  );
  await db.providerLease.update({
    where: { key: "statfin" },
    data: { token: null },
  });
  await assert.rejects(
    importPopulation(db, {
      mode: "fixture",
      job: { id: "expired", claim: "stale" },
    }),
  );
  assert.equal(
    await current(),
    revision.versionId,
    "lost job claim cannot publish",
  );
  const versions = await db.statisticVersion.count();
  await importPopulation(db, { mode: "fixture", dryRun: true });
  assert.equal(await db.statisticVersion.count(), versions);
  let release!: () => void;
  let started!: () => void;
  const gate = new Promise<void>((r) => {
    release = r;
  });
  const ready = new Promise<void>((r) => {
    started = r;
  });
  const held = importPopulation(db, {
    mode: "fixture",
    read: async (q) => {
      started();
      await gate;
      return q ? fixture : metadata;
    },
  });
  await ready;
  try {
    await assert.rejects(
      importPopulation(db, { mode: "fixture" }),
      /PROVIDER_BUSY/,
    );
  } finally {
    release();
  }
  await held;
  const live = await importPopulation(db, {
    mode: "live",
    read: async (q) => (q ? fixture : metadata),
  });
  assert.notEqual(
    live.versionId,
    first.versionId,
    "live and fixture storage isolated",
  );
  const id = await queueJob(db, "test-admin", false, importJob, "fixture");
  await assert.rejects(
    queueJob(db, "test-admin", false, importJob, "live"),
    /different source mode/,
  );
  await runJobTick(db);
  const job = await db.jobRun.findUniqueOrThrow({ where: { id: id! } });
  assert.equal(job.status, "succeeded");

  const municipal = await importPopulation(db, {
    mode: "fixture",
    scope: "municipalities",
  });
  assert.equal(municipal.cells, 1854);
  assert.equal(
    await db.statisticObservation.count({
      where: { versionId: municipal.versionId! },
    }),
    1854,
  );
  const sample = await db.statisticObservation.findUniqueOrThrow({
    where: {
      versionId_areaCode_measureCode_languageCode_countryCode_ageCode_period: {
        countryCode: "SSS",
        ageCode: "SSS",
        versionId: municipal.versionId!,
        areaCode: "KU837",
        measureCode: "vaerak-vaesto",
        languageCode: "SSS",
        period: "2025",
      },
    },
  });
  assert.equal(sample.value?.toString(), "263337");
  assert.equal(
    (await importPopulation(db, { mode: "fixture", scope: "municipalities" }))
      .versionId,
    municipal.versionId,
  );
  const municipalJob = await queueJob(
    db,
    "test-admin",
    false,
    "statfin-municipalities-import",
    "fixture",
  );
  await runJobTick(db);
  assert.equal(
    (await db.jobRun.findUniqueOrThrow({ where: { id: municipalJob! } }))
      .status,
    "succeeded",
  );
  console.log(
    "PASS StatFin exact values, revisions, no-op, failure preservation, fencing, concurrency, dry-run, mode isolation and queued importer",
  );
}
