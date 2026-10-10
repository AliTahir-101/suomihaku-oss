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
  // A reordered page repeats 100 IDs; the second sweep must recover every missing ID.
  let servicePass = 0,
    overlapReads = 0;
  const overlapRead = async (e: Entity, page: number) => {
    if (e === "service") overlapReads++;
    if (e === "service" && page === 1) servicePass++;
    return e === "service" && page === 2 && servicePass === 1
      ? { ...(await read(e, page)), items: services.slice(0, 100) }
      : read(e, page);
  };
  let repaired = await importNationalPtv(db, {
    mode: "fixture",
    read: overlapRead,
  });
  while (repaired.pending)
    repaired = await importNationalPtv(db, {
      mode: "fixture",
      read: overlapRead,
    });
  assert.equal(
    overlapReads,
    15,
    "repair stops when all missing identities are recovered, then verifies source",
  );
  assert.equal(repaired.buildId, resumed.buildId); // identical full capture no-ops
  assert.equal(
    await db.ptvEntity.count({
      where: { buildId: resumed.buildId, entity: "service" },
    }),
    1100,
  );
  // Persistent omissions must exhaust a bounded repair budget, preserving the publication.
  const missingRead = async (e: Entity, page: number) =>
    e === "service" && page === 2
      ? { ...(await read(e, page)), items: services.slice(0, 100) }
      : read(e, page);
  await assert.rejects(async () => {
    for (let tick = 0; tick < 10; tick++) {
      const result = await importNationalPtv(db, {
        mode: "fixture",
        read: missingRead,
      });
      if (!result.pending) throw Error("Incomplete capture published");
    }
  }, /PTV_RECONCILIATION_EXHAUSTED/);
  for (const changeKind of ["published", "archived"] as const) {
    await assert.rejects(async () => {
      for (let tick = 0; tick < 5; tick++) {
        const result = await importNationalPtv(db, {
          mode: "fixture",
          read,
          readChanges: async (_entity, kind) => ({
            page: 1,
            pageSize: 100,
            totalItems: kind === changeKind ? 1 : 0,
            totalPages: kind === changeKind ? 1 : 0,
            items: kind === changeKind ? [{}] : [],
          }),
        });
        if (!result.pending) throw Error("Changed capture published");
      }
    }, /PTV_CHANGED_DURING_RUN/);
  }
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
