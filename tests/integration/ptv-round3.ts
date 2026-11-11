import assert from "node:assert/strict";
import type { Prisma, PrismaClient } from "@prisma/client";
import fixture from "../fixtures/ptv/national.json";
import { importNationalPtv } from "../../src/lib/ptv/national-import";
import {
  entities,
  nationalKey,
  type Entity,
} from "../../src/lib/ptv/national-contract";
import {
  recoverLegacyConnections,
  type SyncState,
} from "../../src/lib/ptv/national-reconcile";
import { sweepExpiredJobRuns } from "../../src/lib/jobs";

const uuid = (i: number) =>
  "00000000-0000-4000-8000-" + String(i).padStart(12, "0");
const envelope = (items: unknown[], page: number) => ({
  page,
  pageSize: 100,
  totalItems: items.length,
  totalPages: Math.ceil(items.length / 100),
  items: items.slice((page - 1) * 100, page * 100),
});
export async function verifyPtvRound3(db: PrismaClient) {
  const key = nationalKey("fixture");
  const original = await db.ptvCatalogue.findUniqueOrThrow({ where: { key } });
  assert.ok(original.currentBuildId);
  const originalBuilds = new Set(
    (
      await db.ptvBuild.findMany({
        where: { catalogueKey: key },
        select: { id: true },
      })
    ).map((b) => b.id),
  );
  const services = Array.from({ length: 201 }, (_, i) => ({
    ...fixture.service.items[0],
    contentId: uuid(i),
  }));
  const connections = services.map((s) => ({
    ...fixture.connection.items[0],
    serviceContentId: s.contentId,
  }));
  const read = async (e: Entity, p: number) =>
    envelope(
      e === "service"
        ? services
        : e === "connection"
          ? connections
          : fixture[e].items,
      p,
    );
  const drain = async (options: Parameters<typeof importNationalPtv>[1]) => {
    for (let i = 0; i < 500; i++) {
      const r = await importNationalPtv(db, options);
      if (!r.pending) return r;
    }
    throw Error("round3 tick budget");
  };
  try {
    const uninterrupted = await drain({ mode: "fixture", read });
    for (const target of ["service", "connection"] as const) {
      const run = await db.jobRun.create({
        data: {
          jobKey: "ptv-finland-import",
          sourceMode: "fixture",
          requestedBy: "round3-fixture",
          status: "running",
          claimToken: "old-claim",
          leaseUntil: new Date(Date.now() + 180000),
        },
      });
      let buildId = "";
      for (let i = 0; i < 12; i++) {
        const r = await importNationalPtv(db, {
          mode: "fixture",
          maxOperations: 1,
          read,
          job: { id: run.id, claim: "old-claim" },
        });
        buildId = r.buildId;
        const b = await db.ptvBuild.findUniqueOrThrow({
          where: { id: buildId },
        });
        if (entities[b.entityIndex] === target && b.nextPage === 2) break;
      }
      const before = await db.ptvBuild.findUniqueOrThrow({
        where: { id: buildId },
      });
      assert.equal(entities[before.entityIndex], target);
      assert.equal(before.nextPage, 2);
      assert.equal((before.syncState as SyncState).epochs?.[target], 1);
      // Simulate process death after committed page 1 and before page 2 commits.
      await db.ptvBuild.update({
        where: { id: buildId },
        data: { startedAt: new Date(Date.now() - 8 * 86400000) },
      });
      await db.jobRun.update({
        where: { id: run.id },
        data: { leaseUntil: new Date(0) },
      });
      await db.providerLease.update({
        where: { key: "ptv" },
        data: { token: "abandoned-provider", expiresAt: new Date(0) },
      });
      await sweepExpiredJobRuns(db);
      const swept = await db.jobRun.findUniqueOrThrow({
        where: { id: run.id },
      });
      assert.equal(swept.status, "queued");
      assert.equal(swept.errorCode, "LEASE_EXPIRED");
      assert.equal(
        (swept.result as { ptvLeaseRecoveries: number }).ptvLeaseRecoveries,
        1,
      );
      assert.equal(
        (await db.ptvBuild.findUniqueOrThrow({ where: { id: buildId } }))
          .status,
        "staging",
      );
      await assert.rejects(
        importNationalPtv(db, {
          mode: "fixture",
          maxOperations: 1,
          read,
          job: { id: run.id, claim: "old-claim" },
        }),
        /PTV_JOB_LEASE_LOST/,
      );
      await db.jobRun.update({
        where: { id: run.id },
        data: {
          status: "running",
          claimToken: "new-claim",
          leaseUntil: new Date(Date.now() + 180000),
        },
      });
      const calls: Array<[Entity, number]> = [];
      const resumed = await importNationalPtv(db, {
        mode: "fixture",
        maxOperations: 1,
        job: { id: run.id, claim: "new-claim" },
        read: async (e, p) => {
          calls.push([e, p]);
          return read(e, p);
        },
      });
      assert.equal(resumed.buildId, buildId);
      assert.deepEqual(
        calls,
        [[target, 2]],
        "exactly one resumed page per invocation",
      );
      assert.equal(
        (await db.ptvBuild.findUniqueOrThrow({ where: { id: buildId } }))
          .nextPage,
        3,
      );
      const done = await drain({
        mode: "fixture",
        read,
        job: { id: run.id, claim: "new-claim" },
      });
      assert.equal(
        done.buildId,
        uninterrupted.buildId,
        "resumed census equals uninterrupted publication",
      );
      await db.jobRun.update({
        where: { id: run.id },
        data: { status: "succeeded", claimToken: null, leaseUntil: null },
      });
    }
    for (const legacyKind of ["mixed", "covered", "state"] as const) {
      const legacyState = legacyKind === "state";
      // Copy a complete candidate, including one obsolete pair unseen in the fresh census.
      const candidate = await db.ptvBuild.create({
        data: {
          catalogueKey: key,
          captureVersion: 3,
          entityIndex: 5,
          resourceTotals: {
            organization: fixture.organization.items.length,
            "general-description": fixture["general-description"].items.length,
            service: services.length,
            "service-channel": fixture["service-channel"].items.length,
            connection: connections.length + 1,
          },
          syncState: {
            phase: "verify",
            index: 4,
            delta: { step: "remove", page: 1, changed: false, retries: 0 },
            ...(legacyState ? { connectionArchives: [uuid(999)] } : {}),
          },
        },
      });
      const sourceRows = await db.ptvEntity.findMany({
        where: { buildId: uninterrupted.buildId },
      });
      await db.ptvEntity.createMany({
        data: sourceRows.map((r) => ({
          ...r,
          payload: r.payload as Prisma.InputJsonValue,
          buildId: candidate.id,
        })),
      });
      const pair =
        connections[0].serviceContentId +
        "/" +
        connections[0].serviceChannelContentId;
      const connectionRow = sourceRows.find((r) => r.entity === "connection")!;
      await db.ptvEntity.create({
        data: {
          ...connectionRow,
          buildId: candidate.id,
          contentId: uuid(998) + "/" + connections[0].serviceChannelContentId,
          payload: connectionRow.payload as Prisma.InputJsonValue,
        },
      });
      await db.ptvChange.createMany({
        data: [
          ...(legacyState
            ? []
            : [
                {
                  buildId: candidate.id,
                  entity: "connection",
                  kind: legacyKind === "covered" ? "covered" : "archived",
                  contentId: uuid(999),
                  fingerprint: "",
                  record: {},
                },
              ]),
          {
            buildId: candidate.id,
            entity: "connection",
            kind: "archived",
            contentId: pair,
            fingerprint: "",
            record: {},
          },
          {
            buildId: candidate.id,
            entity: "service",
            kind: "covered",
            contentId: uuid(1),
            fingerprint: "",
            record: {},
          },
        ],
      });
      const repaired = await importNationalPtv(db, {
        mode: "fixture",
        maxOperations: 1,
        read,
      });
      assert.equal(repaired.buildId, candidate.id);
      const saved = await db.ptvBuild.findUniqueOrThrow({
        where: { id: candidate.id },
      });
      assert.equal(saved.entityIndex, 4);
      assert.equal(saved.nextPage, 2);
      const state = saved.syncState as SyncState;
      assert.equal(state.epochs?.connection, 2);
      assert.equal(state.repairs?.connection, 1);
      assert.equal(state.connectionArchives, undefined);
      assert.equal(
        await db.ptvChange.count({
          where: { buildId: candidate.id, entity: "connection" },
        }),
        0,
      );
      assert.equal(
        await db.ptvChange.count({
          where: { buildId: candidate.id, entity: "service" },
        }),
        1,
      );
      assert.equal(
        (await db.ptvCatalogue.findUniqueOrThrow({ where: { key } }))
          .currentBuildId,
        uninterrupted.buildId,
      );
      await importNationalPtv(db, { mode: "fixture", maxOperations: 1, read });
      const next = await db.ptvBuild.findUniqueOrThrow({
        where: { id: candidate.id },
      });
      assert.equal(next.nextPage, 3);
      assert.equal(
        (next.syncState as SyncState).repairs?.connection,
        1,
        "migration must not repeat",
      );
      assert.equal(
        (await drain({ mode: "fixture", read })).buildId,
        uninterrupted.buildId,
      );
    }
    const capped = await db.ptvBuild.create({
      data: {
        catalogueKey: key,
        captureVersion: 3,
        entityIndex: 5,
        syncState: {
          index: 4,
          connectionArchives: [uuid(999)],
          repairs: { connection: 3 },
        },
      },
    });
    await assert.rejects(
      recoverLegacyConnections(db, capped, async () => {}),
      /PTV_RECONCILIATION_EXHAUSTED/,
    );
    assert.deepEqual(
      (await db.ptvBuild.findUniqueOrThrow({ where: { id: capped.id } }))
        .syncState,
      capped.syncState,
      "repair cap rolls back atomically",
    );
    await assert.rejects(
      recoverLegacyConnections(db, capped, async () => {
        throw Error("PTV_JOB_LEASE_LOST");
      }),
      /PTV_JOB_LEASE_LOST/,
    );
  } finally {
    // Restore only this fixture catalogue and remove only this test's candidates.
    await db.ptvCatalogue.update({
      where: { key },
      data: { currentBuildId: original.currentBuildId },
    });
    const added = (
      await db.ptvBuild.findMany({
        where: { catalogueKey: key },
        select: { id: true },
      })
    ).filter((b) => !originalBuilds.has(b.id));
    await db.ptvBuild.deleteMany({
      where: { id: { in: added.map((b) => b.id) } },
    });
  }
  console.log(
    "PASS PTV legacy mixed receipts/state, one-time fresh epoch/census, cap/fence rollback; service/connection kill -> sweep -> page resume -> identical publication",
  );
}
