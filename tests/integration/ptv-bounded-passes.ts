import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import type { Prisma, PrismaClient, PtvBuild } from "@prisma/client";
import fixture from "../fixtures/ptv/national.json";
import {
  nationalContent,
  nationalKey,
  normalizeEntity,
} from "../../src/lib/ptv/national-contract";
import {
  reconcileResource,
  type ChangeReader,
  type SyncState,
} from "../../src/lib/ptv/national-reconcile";
import { PtvReconciliationError } from "../../src/lib/ptv/reconciliation-diagnostics";
import { importNationalPtv } from "../../src/lib/ptv/national-import";
import { PtvWorkYield } from "../../src/lib/ptv/work-budget";

const uuid = (i: number) =>
  "10000000-0000-4000-8000-" + String(i).padStart(12, "0");
const service = (i: number, name = "Original service " + i) => ({
  ...fixture.service.items[0],
  contentId: uuid(i),
  languageVersions: { en: { name } },
});
const envelope = (items: unknown[], page: number) => ({
  page,
  pageSize: 100,
  totalItems: items.length,
  totalPages: Math.ceil(items.length / 100),
  items: items.slice((page - 1) * 100, page * 100),
});
const fence = async () => {};

/** Real SQL/checkpoint coverage. The caller supplies its disposable database. */
export async function verifyPtvBoundedPasses(db: PrismaClient) {
  const key = nationalKey("fixture");
  const previous = await db.ptvCatalogue.findUnique({ where: { key } });
  await db.ptvCatalogue.upsert({ where: { key }, create: { key }, update: {} });
  const created: string[] = [];
  const createdJobs: string[] = [];
  const original = service(1);
  const rows = (buildId: string, items: ReturnType<typeof service>[]) =>
    items.map((item) => ({
      ...normalizeEntity("service", item),
      buildId,
      scanEpoch: 1,
    }));
  const makeBuild = async (syncState: Prisma.InputJsonValue = {}) => {
    // The schema allows only one staging build per catalogue. Each preceding
    // scenario has completed its assertions; retire only our own candidate
    // before starting the next one, retaining its records until final cleanup.
    await db.ptvBuild.updateMany({
      where: { catalogueKey: key, id: { in: created }, status: "staging" },
      data: { status: "failed" },
    });
    const build = await db.ptvBuild.create({
      data: {
        catalogueKey: key,
        captureVersion: 3,
        entityIndex: 5,
        resourceTotals: { service: 1 },
        syncState: {
          phase: "catchup",
          index: 2,
          ...(syncState as Prisma.InputJsonObject),
        },
      },
    });
    created.push(build.id);
    await db.ptvEntity.createMany({ data: rows(build.id, [original]) });
    return build;
  };
  const reload = (id: string) =>
    db.ptvBuild.findUniqueOrThrow({ where: { id } });
  const state = (build: PtvBuild) => build.syncState as SyncState;
  const serviceRows = (buildId: string) =>
    db.ptvEntity.findMany({
      where: { buildId, entity: "service" },
      select: { contentId: true, name: true, scanEpoch: true },
      orderBy: { contentId: "asc" },
      take: 405,
    });
  let publishedId: string | null = null;
  const assertUnchanged = async (buildId: string) => {
    assert.equal(
      (await db.ptvCatalogue.findUniqueOrThrow({ where: { key } }))
        .currentBuildId,
      publishedId,
      "an unfinished resource pass must not replace the public catalogue",
    );
    assert.deepEqual(
      await serviceRows(buildId),
      [
        {
          contentId: original.contentId,
          name: "Original service 1",
          scanEpoch: 1,
        },
      ],
      "an unstable inbox must neither delete nor update candidate entities",
    );
  };
  const step = async (
    id: string,
    changes: ChangeReader,
    current = [original],
    claimFence = fence,
  ) =>
    reconcileResource(
      db,
      await reload(id),
      async (_entity, page) => envelope(current, page),
      changes,
      claimFence,
    );
  try {
    const published = await makeBuild();
    publishedId = published.id;
    await db.ptvBuild.update({
      where: { id: published.id },
      data: { status: "published", publishedAt: new Date() },
    });
    await db.ptvCatalogue.update({
      where: { key },
      data: { currentBuildId: published.id },
    });

    // The normal importer makes useful progress in a bounded burst. Yielding
    // between pages keeps committed work and releases its provider lease so the
    // next invocation can resume. This injects the budget signal; the transport
    // tests separately exercise the actual time/request/byte thresholds.
    const burst = await makeBuild();
    await db.ptvBuild.update({
      where: { id: burst.id },
      data: { entityIndex: 2 },
    });
    const job = await db.jobRun.create({
      data: {
        jobKey: "ptv-finland-import",
        sourceMode: "fixture",
        requestedBy: "bounded-passes-fixture",
        status: "running",
        claimToken: "bounded-first-claim",
        leaseUntil: new Date(Date.now() + 180000),
      },
    });
    createdJobs.push(job.id);
    const many = Array.from({ length: 1001 }, (_, i) => service(i + 1));
    const burstPages: number[] = [];
    const readMany = async (entity: string, page: number) => {
      assert.equal(entity, "service");
      burstPages.push(page);
      return envelope(many, page);
    };
    const claim = { id: job.id, claim: "bounded-first-claim" };
    const firstBurst = await importNationalPtv(db, {
      mode: "fixture",
      read: readMany,
      job: claim,
    });
    assert.equal(firstBurst.buildId, burst.id);
    assert.equal(firstBurst.pending, true);
    assert.equal(firstBurst.published, false);
    assert.deepEqual(burstPages, [1, 2, 3, 4, 5, 6, 7, 8]);
    assert.equal((await reload(burst.id)).nextPage, 9);
    assert.equal(
      await db.ptvEntity.count({ where: { buildId: burst.id } }),
      800,
    );
    assert.equal(
      (await db.providerLease.findUniqueOrThrow({ where: { key: "ptv" } }))
        .token,
      null,
    );

    const yielded = await importNationalPtv(db, {
      mode: "fixture",
      job: claim,
      read: async (entity, page) => {
        if (page === 10) throw new PtvWorkYield();
        return readMany(entity, page);
      },
    });
    assert.equal(yielded.buildId, burst.id);
    assert.equal(yielded.pending, true);
    const checkpoint = await reload(burst.id);
    assert.equal(checkpoint.nextPage, 10);
    assert.equal(checkpoint.expectedTotal, 1001);
    assert.equal(checkpoint.status, "staging");
    assert.equal(checkpoint.errorCode, null);
    assert.equal(
      await db.ptvEntity.count({ where: { buildId: burst.id } }),
      900,
    );
    assert.equal(
      (await db.providerLease.findUniqueOrThrow({ where: { key: "ptv" } }))
        .token,
      null,
    );
    assert.equal(
      (await db.jobRun.findUniqueOrThrow({ where: { id: job.id } })).claimToken,
      claim.claim,
    );
    await importNationalPtv(db, {
      mode: "fixture",
      maxOperations: 1,
      read: readMany,
      job: claim,
    });
    assert.equal((await reload(burst.id)).nextPage, 11);
    assert.equal(
      await db.ptvEntity.count({ where: { buildId: burst.id } }),
      1000,
    );

    // A claim lost after the read cannot commit the page or quarantine the
    // resumable build; the new owner continues from the same durable page.
    await assert.rejects(
      importNationalPtv(db, {
        mode: "fixture",
        maxOperations: 1,
        job: claim,
        read: async (entity, page) => {
          await db.jobRun.update({
            where: { id: job.id },
            data: { claimToken: "bounded-second-claim" },
          });
          return readMany(entity, page);
        },
      }),
      /PTV_JOB_LEASE_LOST/,
    );
    assert.equal((await reload(burst.id)).nextPage, 11);
    assert.equal((await reload(burst.id)).status, "staging");
    assert.equal(
      await db.ptvEntity.count({ where: { buildId: burst.id } }),
      1000,
    );
    assert.equal(
      (await db.providerLease.findUniqueOrThrow({ where: { key: "ptv" } }))
        .token,
      null,
    );
    await importNationalPtv(db, {
      mode: "fixture",
      maxOperations: 1,
      read: readMany,
      job: { id: job.id, claim: "bounded-second-claim" },
    });
    assert.equal((await reload(burst.id)).entityIndex, 3);
    assert.equal(
      await db.ptvEntity.count({ where: { buildId: burst.id } }),
      1001,
    );
    assert.equal(
      (await db.ptvCatalogue.findUniqueOrThrow({ where: { key } }))
        .currentBuildId,
      publishedId,
    );

    // Census boundaries also survive a later invocation and changing totals.
    // Completing the originally bounded resource must not publish stale data;
    // catch-up still has to reconcile its observed count and missing changes.
    for (const direction of ["grow", "shrink"] as const) {
      const census = await makeBuild({ scanOnly: true });
      await db.ptvBuild.update({
        where: { id: census.id },
        data: { entityIndex: 2 },
      });
      const censusPages: number[] = [];
      const censusRead = async (entity: string, page: number) => {
        assert.equal(entity, "service");
        censusPages.push(page);
        return envelope(
          page === 1
            ? many.slice(0, 201)
            : direction === "grow"
              ? many.slice(0, 401)
              : [original],
          page,
        );
      };
      await importNationalPtv(db, {
        mode: "fixture",
        maxOperations: 1,
        read: censusRead,
      });
      const savedCensus = await reload(census.id);
      assert.equal(savedCensus.nextPage, 2);
      assert.equal(savedCensus.expectedTotal, 201);
      const resumedCensus = await importNationalPtv(db, {
        mode: "fixture",
        read: censusRead,
        readChanges: async () => {
          throw Error("catch-up must start in a later invocation");
        },
      });
      assert.equal(resumedCensus.buildId, census.id);
      assert.equal(resumedCensus.pending, true);
      assert.equal(resumedCensus.published, false);
      assert.deepEqual(censusPages, [1, 2, 3]);
      const finishedCensus = await reload(census.id);
      assert.equal(finishedCensus.entityIndex, 5);
      assert.equal(finishedCensus.expectedTotal, null);
      assert.equal(finishedCensus.status, "staging");
      assert.equal(
        (finishedCensus.resourceTotals as Record<string, number>).service,
        direction === "grow" ? 401 : 1,
      );
      assert.equal(
        await db.ptvEntity.count({ where: { buildId: census.id } }),
        direction === "grow" ? 300 : 100,
      );
      assert.equal(
        (await db.ptvCatalogue.findUniqueOrThrow({ where: { key } }))
          .currentBuildId,
        publishedId,
      );
    }

    // A growing archive feed finishes its original three pages. Because its
    // unioned ids exceed the frozen total, it never publishes: it restarts the
    // archived feed as a bounded retry and clears the unstable inbox.
    const grow = await makeBuild();
    const trace: string[] = [];
    const archives = Array.from({ length: 301 }, (_, i) => ({
      contentId: uuid(i + 1),
    }));
    const replacement = [
      service(1, "Settled replacement"),
      service(900, "New service"),
    ];
    const growing: ChangeReader = async (_entity, kind, since, page) => {
      assert.equal(since.getTime(), grow.startedAt.getTime() - 2 * 3600000);
      trace.push(kind + ":" + page);
      return envelope(
        kind === "archived"
          ? archives.slice(0, page === 1 ? 201 : 301)
          : replacement,
        page,
      );
    };
    await step(grow.id, growing);
    const dirty = await step(grow.id, growing);
    assert.equal(state(dirty).delta?.page, 3);
    assert.equal(state(dirty).delta?.retries, 0);
    assert.equal(state(dirty).delta?.pageCeiling, 3);
    assert.equal(state(dirty).delta?.instability?.reason, "total-changed");
    await assertUnchanged(grow.id);
    const dirtyCheckpoint = (await reload(grow.id)).syncState;
    const beforeRefused = trace.length;
    await assert.rejects(
      step(grow.id, growing, replacement, async () => {
        throw Error("PTV_JOB_LEASE_LOST");
      }),
      /PTV_JOB_LEASE_LOST/,
    );
    assert.deepEqual((await reload(grow.id)).syncState, dirtyCheckpoint);
    // A refused invocation cannot commit progress, whether fenced before or
    // after reading; exclude its attempted read from the successful-page trace.
    trace.splice(beforeRefused);
    // The final archived page unions to 300 ids against a frozen total of 201.
    // A negative gap means records left the feed mid-pass, so the resource is
    // not published: the archived feed restarts as a bounded retry (archived and
    // total retry counters advance, published retries stay at zero) and the
    // unstable inbox is cleared, never applied to the catalogue.
    const moved = await step(grow.id, growing);
    assert.deepEqual(trace, ["archived:1", "archived:2", "archived:3"]);
    assert.equal(state(moved).delta?.step, "archived");
    assert.equal(state(moved).delta?.page, 1);
    assert.equal(state(moved).delta?.archivedRetries, 1);
    assert.equal(state(moved).delta?.totalRetries, 1);
    assert.equal(state(moved).delta?.retries, 0);
    assert.equal(state(moved).delta?.instability, undefined);
    assert.equal(await db.ptvChange.count({ where: { buildId: grow.id } }), 0);
    await assertUnchanged(grow.id);

    const settled: ChangeReader = async (_e, kind, since, page) => {
      assert.equal(since.getTime(), grow.startedAt.getTime() - 2 * 3600000);
      return envelope(kind === "archived" ? [] : replacement, page);
    };
    for (let i = 0; i < 12; i++) {
      const next = await step(grow.id, settled, replacement);
      if (state(next).index === 3) break;
    }
    assert.equal(
      state(await reload(grow.id)).index,
      3,
      "a stable replay applies and completes the service resource",
    );
    assert.deepEqual(await serviceRows(grow.id), [
      { contentId: uuid(1), name: "Settled replacement", scanEpoch: 1 },
      { contentId: uuid(900), name: "New service", scanEpoch: 1 },
    ]);
    assert.equal(
      (await db.ptvCatalogue.findUniqueOrThrow({ where: { key } }))
        .currentBuildId,
      publishedId,
    );

    // Old durable checkpoints must pin the original saved total, not the newer
    // response. The remaining pages finish without expanding from three to five.
    const old = await makeBuild({
      delta: {
        step: "published",
        page: 2,
        total: 201,
        changed: false,
        retries: 0,
      },
    });
    const expanded = Array.from({ length: 401 }, (_, i) => service(i + 1));
    await db.ptvChange.createMany({
      data: expanded.slice(0, 100).map((item) => {
        const record = normalizeEntity("service", item);
        return {
          buildId: old.id,
          entity: "service",
          kind: "published",
          contentId: item.contentId,
          fingerprint: createHash("sha256")
            .update(nationalContent(record.payload))
            .digest("hex"),
          record: record as unknown as Prisma.InputJsonValue,
        };
      }),
    });
    const oldPages: number[] = [];
    const oldChanges: ChangeReader = async (_e, kind, _s, page) => {
      assert.equal(kind, "published");
      oldPages.push(page);
      return envelope(expanded, page);
    };
    const oldNext = await step(old.id, oldChanges);
    assert.equal(state(oldNext).delta?.pageCeiling, 3);
    assert.equal(state(oldNext).delta?.page, 3);
    assert.equal(state(oldNext).delta?.retries, 0);
    await step(old.id, oldChanges);
    assert.deepEqual(oldPages, [2, 3]);
    assert.equal(state(await reload(old.id)).delta?.retries, 1);
    await assertUnchanged(old.id);

    // Shrinking responses can supply valid empty pages beyond their new end;
    // finish the pinned pass rather than treating those responses as completion.
    const shrink = await makeBuild();
    const shrinkPages: number[] = [];
    const shrinking: ChangeReader = async (_e, kind, _s, page) => {
      if (kind === "archived") return envelope([], page);
      shrinkPages.push(page);
      return envelope(page === 1 ? expanded.slice(0, 201) : [original], page);
    };
    for (let i = 0; i < 4; i++) await step(shrink.id, shrinking);
    assert.deepEqual(shrinkPages, [1, 2, 3]);
    assert.equal(state(await reload(shrink.id)).delta?.retries, 1);
    await assertUnchanged(shrink.id);

    // Same-total conflicting overlaps are marked, but neither applied nor reset
    // before page 3. The first marker survives until the resource pass ends.
    const conflict = await makeBuild();
    const conflicted: ChangeReader = async (_e, kind, _s, page) => {
      if (kind === "archived") return envelope([], page);
      const response = envelope(expanded.slice(0, 201), page);
      if (page === 2)
        response.items[0] = service(1, "Conflicting later observation");
      return response;
    };
    await step(conflict.id, conflicted);
    await step(conflict.id, conflicted);
    const conflictedCheckpoint = await step(conflict.id, conflicted);
    assert.equal(state(conflictedCheckpoint).delta?.page, 3);
    assert.equal(state(conflictedCheckpoint).delta?.retries, 0);
    assert.equal(
      state(conflictedCheckpoint).delta?.instability?.reason,
      "content-changed",
    );
    await assertUnchanged(conflict.id);
    await step(conflict.id, conflicted);
    assert.equal(state(await reload(conflict.id)).delta?.retries, 1);
    await assertUnchanged(conflict.id);

    // Identical overlaps are not content conflicts. Their missing unique IDs
    // still block application, and four fully traversed attempts exhaust safely.
    const exhausted = await makeBuild();
    const attemptedPages: number[] = [];
    const missing: ChangeReader = async (_e, kind, _s, page) => {
      if (kind === "archived") return envelope([], page);
      attemptedPages.push(page);
      const response = envelope(expanded.slice(0, 201), page);
      if (page === 2) response.items = expanded.slice(0, 100);
      return response;
    };
    let failure: unknown;
    for (let i = 0; i < 20; i++) {
      try {
        await step(exhausted.id, missing);
      } catch (error) {
        failure = error;
        break;
      }
      await assertUnchanged(exhausted.id);
    }
    assert.ok(failure instanceof PtvReconciliationError);
    assert.equal(failure.message, "PTV_RECONCILIATION_EXHAUSTED");
    assert.deepEqual(attemptedPages, [1, 2, 3, 1, 2, 3, 1, 2, 3, 1, 2, 3]);
    assert.equal(state(await reload(exhausted.id)).delta?.retries, 3);
    assert.equal(failure.ptv?.reason, "unique-count-mismatch");
    assert.equal(failure.ptv?.resource, "service");
    assert.equal(failure.ptv?.feed, "published");
    assert.equal(failure.ptv?.expected, 201);
    assert.equal(failure.ptv?.observed, 101);
    await assertUnchanged(exhausted.id);
  } finally {
    // Only this disposable fixture catalogue and this test's exact IDs change.
    await db.ptvCatalogue.update({
      where: { key },
      data: { currentBuildId: previous?.currentBuildId ?? null },
    });
    await db.ptvBuild.deleteMany({
      where: { catalogueKey: key, id: { in: created } },
    });
    await db.jobRun.deleteMany({
      where: { id: { in: createdJobs }, requestedBy: "bounded-passes-fixture" },
    });
    if (!previous) await db.ptvCatalogue.delete({ where: { key } });
  }
  console.log(
    "PASS PTV bounded census/feed passes, default bursts, graceful yield and claim resume, persistent instability, deferred mutation, stable replay and exhausted-pass diagnostics",
  );
}
