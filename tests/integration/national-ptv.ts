import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import fixture from "../fixtures/ptv/national.json";
import { importNationalPtv } from "../../src/lib/ptv/national-import";
import { nationalKey, type Entity } from "../../src/lib/ptv/national-contract";
export async function verifyNationalPtv(db: PrismaClient) {
  const first = await importNationalPtv(db, { mode: "fixture" });
  assert.equal(first.published, true);
  const repeated = await importNationalPtv(db, { mode: "fixture" });
  assert.equal(repeated.published, false);
  assert.equal(repeated.buildId, first.buildId);
  let migrations = 0;
  const migrationOnly = await importNationalPtv(db, {
    mode: "fixture",
    read: async (e) => ({
      ...fixture[e],
      items: fixture[e].items.map((r) => ({
        ...r,
        migratedAt: new Date(1791676800000 + ++migrations * 1000).toISOString(),
      })),
    }),
  });
  assert.equal(migrationOnly.published, false);
  assert.equal(migrationOnly.buildId, first.buildId);
  let reads = 0;
  await assert.rejects(
    importNationalPtv(db, {
      mode: "fixture",
      read: async (e) => ({
        ...fixture[e],
        items: fixture[e].items.map((r) => ({
          ...r,
          publishedAt: new Date(1791676800000 + ++reads * 1000).toISOString(),
        })),
      }),
    }),
    /PTV_CHANGED_DURING_RUN/,
  );
  const key = nationalKey("fixture");
  const previous = (await db.ptvCatalogue.findUniqueOrThrow({ where: { key } }))
    .currentBuildId;
  const services = Array.from({ length: 1100 }, (_, i) => ({
    ...fixture.service.items[0],
    contentId: "00000000-0000-4000-8000-" + String(i).padStart(12, "0"),
  }));
  const read = async (e: Entity, page: number) =>
    e === "service"
      ? {
          page,
          pageSize: 100,
          totalItems: 1100,
          totalPages: 11,
          items: services.slice((page - 1) * 100, page * 100),
        }
      : fixture[e];
  const pending = await importNationalPtv(db, { mode: "fixture", read });
  assert.equal(pending.pending, true);
  assert.equal(
    (await db.ptvCatalogue.findUniqueOrThrow({ where: { key } }))
      .currentBuildId,
    previous,
  );
  const staged = await db.ptvBuild.findUniqueOrThrow({
    where: { id: pending.buildId },
  });
  assert.equal(staged.nextPage, 9);
  await assert.rejects(
    importNationalPtv(db, {
      mode: "fixture",
      read: async () => {
        throw Error("PTV_NETWORK");
      },
    }),
    /PTV_NETWORK/,
  );
  assert.equal(
    (await db.ptvBuild.findUniqueOrThrow({ where: { id: pending.buildId } }))
      .nextPage,
    9,
  );
  const resumed = await importNationalPtv(db, { mode: "fixture", read });
  assert.equal(resumed.buildId, pending.buildId);
  assert.equal(resumed.published, true);
  assert.equal(
    await db.ptvEntity.count({
      where: { buildId: resumed.buildId, entity: "service" },
    }),
    1100,
  );
  await assert.rejects(
    importNationalPtv(db, { mode: "fixture" }),
    /PTV_REMOVAL_REVIEW/,
  );
  assert.equal(
    (await db.ptvCatalogue.findUniqueOrThrow({ where: { key } }))
      .currentBuildId,
    resumed.buildId,
  );
  await assert.rejects(
    importNationalPtv(db, {
      mode: "fixture",
      read: async (e, page) =>
        e === "service" && page === 2
          ? { ...(await read(e, page)), items: services.slice(0, 100) }
          : read(e, page),
    }),
    /PTV_DUPLICATE/,
  );
  assert.equal(
    (await db.ptvCatalogue.findUniqueOrThrow({ where: { key } }))
      .currentBuildId,
    resumed.buildId,
  );
  await assert.rejects(
    importNationalPtv(db, {
      mode: "live",
      job: { id: "missing", claim: "missing" },
      read: async (e) => fixture[e],
    }),
    /PTV_JOB_LEASE_LOST/,
  );
  assert.equal(
    (
      await db.ptvCatalogue.findUniqueOrThrow({
        where: { key: nationalKey("live") },
      })
    ).currentBuildId,
    null,
  );
  console.log(
    "PASS national PTV checkpoint/resume, transient failures, partial publication, removals, mode isolation and stale-job fencing",
  );
}
