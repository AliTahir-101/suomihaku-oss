import { test } from "node:test";
import assert from "node:assert/strict";
import type { PrismaClient, PtvBuild } from "@prisma/client";
import {
  reconcileResource,
  getArchivedGapWarnings,
  type ChangeReader,
  type SyncState,
  ptvArchivedGapFraction,
  ptvArchivedGapMaxRecords,
} from "../../src/lib/ptv/national-reconcile";
import { PtvReconciliationError } from "../../src/lib/ptv/reconciliation-diagnostics";

const uuid = (i: number) =>
  "20000000-0000-4000-8000-" + String(i).padStart(12, "0");

const fence = async () => {};

type MockPtvChange = {
  contentId: string;
  fingerprint: string;
  kind: string;
};

function createMockDb(
  getBuild: () => PtvBuild,
  setBuild: (b: PtvBuild) => void,
  ptvChanges: Map<string, MockPtvChange>,
) {
  return {
    $transaction: async (run: (tx: unknown) => Promise<PtvBuild>) => {
      const tx = {
        ptvBuild: {
          update: async ({ data }: { data: Partial<PtvBuild> }) => {
            const build = { ...getBuild(), ...data } as PtvBuild;
            setBuild(build);
            return build;
          },
        },
        ptvChange: {
          deleteMany: async ({
            where,
          }: {
            where: {
              buildId: string;
              entity: string;
              kind?: string | { in: string[] };
            };
          }) => {
            const kindsToDelete =
              typeof where.kind === "string"
                ? [where.kind]
                : where.kind?.in ?? [];
            if (kindsToDelete.length > 0) {
              for (const [key, value] of [...ptvChanges.entries()]) {
                if (kindsToDelete.includes(value.kind)) {
                  ptvChanges.delete(key);
                }
              }
            } else {
              ptvChanges.clear();
            }
            return { count: 0 };
          },
          createMany: async ({
            data,
          }: {
            data: Array<{ contentId: string; fingerprint: string; kind: string }>;
          }) => {
            for (const row of data) {
              const key = `${row.kind}:${row.contentId}`;
              if (!ptvChanges.has(key)) {
                ptvChanges.set(key, row);
              }
            }
            return { count: data.length };
          },
          findMany: async ({
            where,
          }: {
            where: { kind: string; contentId?: { in: string[] } };
          }) => {
            const result: Array<{ contentId: string; fingerprint: string }> = [];
            for (const [key, value] of ptvChanges.entries()) {
              if (key.startsWith(where.kind + ":")) {
                if (
                  !where.contentId?.in ||
                  where.contentId.in.includes(value.contentId)
                ) {
                  result.push(value);
                }
              }
            }
            return result.slice(0, 100);
          },
          count: async ({ where }: { where: { kind: string } }) => {
            let count = 0;
            for (const key of ptvChanges.keys()) {
              if (key.startsWith(where.kind + ":")) {
                count++;
              }
            }
            return count;
          },
        },
      };
      return run(tx);
    },
  } as unknown as PrismaClient;
}

function createArchivedEnvelope(
  ids: string[],
  page: number,
  totalReported: number,
  isConnection = false,
) {
  const pageSize = 100;
  const expectedItemsOnPage = Math.min(
    pageSize,
    Math.max(0, totalReported - (page - 1) * pageSize),
  );
  const start = (page - 1) * pageSize;
  const pageIds = ids.slice(start, start + expectedItemsOnPage);
  while (pageIds.length < expectedItemsOnPage) {
    pageIds.push(pageIds[pageIds.length % Math.max(1, pageIds.length)] ?? ids[0]);
  }
  return {
    page,
    pageSize,
    totalItems: totalReported,
    totalPages: Math.ceil(totalReported / pageSize),
    items: pageIds.map((contentId) =>
      isConnection
        ? { serviceContentId: contentId, serviceChannelContentId: uuid(9999) }
        : { contentId },
    ),
  };
}

function createPublishedEnvelope(items: unknown[], page: number) {
  const pageSize = 100;
  const totalItems = items.length;
  return {
    page,
    pageSize,
    totalItems,
    totalPages: Math.ceil(totalItems / pageSize),
    items: items.slice((page - 1) * pageSize, page * pageSize),
  };
}

function createInitialBuild(id: string, entityIndex = 2): PtvBuild {
  return {
    id,
    catalogueKey: "test",
    entityIndex: 5,
    nextPage: 1,
    startedAt: new Date(),
    resourceTotals: {},
    syncState: {
      phase: "catchup",
      index: entityIndex,
    } as SyncState,
  } as unknown as PtvBuild;
}

// Entity indices: 0=organization, 1=general-description, 2=service, 3=service-channel, 4=connection
// Gap tolerance is ONLY allowed for connection resource (index 4)

void test("archived feed gap tolerance: small gap tolerated only after all retries exhausted with consistent gaps", async () => {
  const totalReported = 110;
  const actualUnique = 105;
  const gap = totalReported - actualUnique;

  assert.ok(
    gap <=
      Math.min(
        ptvArchivedGapMaxRecords,
        Math.ceil(totalReported * ptvArchivedGapFraction),
      ),
    "test setup: gap should be within tolerance bounds",
  );

  const allIds = Array.from({ length: actualUnique }, (_, i) => uuid(i + 1));
  const duplicates = allIds.slice(0, gap);
  const idsWithDuplicates = [...allIds, ...duplicates];

  // Use connection resource (index 4) since gap tolerance only applies to connection
  let build = createInitialBuild("test-small-gap", 4);
  const ptvChanges = new Map<string, MockPtvChange>();
  const db = createMockDb(
    () => build,
    (b) => (build = b),
    ptvChanges,
  );

  let attemptCount = 0;
  const changeReader: ChangeReader = async (_entity, kind, _since, page) => {
    if (kind === "archived") {
      if (page === 1) attemptCount++;
      // Use connection format (isConnection = true)
      return createArchivedEnvelope(idsWithDuplicates, page, totalReported, true);
    }
    return createPublishedEnvelope([], page);
  };

  for (let step = 0; step < 50; step++) {
    build = await reconcileResource(
      db,
      build,
      async () => createPublishedEnvelope([], 1),
      changeReader,
      fence,
    );
    const state = build.syncState as SyncState;
    if (state.delta?.step === "published") {
      break;
    }
  }

  const state = build.syncState as SyncState;
  assert.equal(state.delta?.step, "published", "should proceed to published step");
  assert.equal(attemptCount, 4, "should have made 4 attempts (initial + 3 retries)");

  const warnings = getArchivedGapWarnings(build);
  assert.equal(warnings.length, 1, "should have exactly one warning (deduped)");
  assert.equal(warnings[0].resource, "connection");
  assert.equal(warnings[0].feed, "archived");
  assert.equal(warnings[0].expected, totalReported);
  assert.equal(warnings[0].observed, actualUnique);
  assert.equal(warnings[0].retryAttempt, 4);
});

void test("archived feed gap tolerance: large gap fails even after retries", async () => {
  const totalReported = 200;
  const actualUnique = 100;
  const gap = totalReported - actualUnique;

  assert.ok(
    gap > ptvArchivedGapMaxRecords ||
      gap > Math.ceil(totalReported * ptvArchivedGapFraction),
    "test setup: gap should exceed tolerance bounds",
  );

  const allIds = Array.from({ length: actualUnique }, (_, i) => uuid(i + 1));
  const duplicates = Array.from({ length: gap }, (_, i) => allIds[i % actualUnique]);
  const idsWithDuplicates = [...allIds, ...duplicates];

  let build = createInitialBuild("test-large-gap");
  const ptvChanges = new Map<string, MockPtvChange>();
  const db = createMockDb(
    () => build,
    (b) => (build = b),
    ptvChanges,
  );

  const changeReader: ChangeReader = async (_entity, kind, _since, page) => {
    if (kind === "archived") {
      return createArchivedEnvelope(idsWithDuplicates, page, totalReported);
    }
    return createPublishedEnvelope([], page);
  };

  let failure: unknown;
  for (let step = 0; step < 50; step++) {
    try {
      build = await reconcileResource(
        db,
        build,
        async () => createPublishedEnvelope([], 1),
        changeReader,
        fence,
      );
    } catch (error) {
      failure = error;
      break;
    }
  }

  assert.ok(failure instanceof PtvReconciliationError);
  assert.equal(failure.message, "PTV_RECONCILIATION_EXHAUSTED");
  assert.equal(failure.ptv?.reason, "unique-count-mismatch");
  assert.equal(failure.ptv?.feed, "archived");
  assert.equal(getArchivedGapWarnings(build).length, 0);
});

void test("archived feed gap tolerance: union accumulates IDs across retries", async () => {
  const totalReported = 110;
  const allIds = Array.from({ length: 105 }, (_, i) => uuid(i + 1));

  // Use connection resource (index 4) since gap tolerance only applies to connection
  let build = createInitialBuild("test-union-recovery", 4);
  const ptvChanges = new Map<string, MockPtvChange>();
  const db = createMockDb(
    () => build,
    (b) => (build = b),
    ptvChanges,
  );

  let attemptNum = 0;
  const changeReader: ChangeReader = async (_entity, kind, _since, page) => {
    if (kind === "archived") {
      if (page === 1) attemptNum++;
      // Use connection format (isConnection = true)
      return createArchivedEnvelope(allIds, page, totalReported, true);
    }
    return createPublishedEnvelope([], page);
  };

  for (let step = 0; step < 100; step++) {
    build = await reconcileResource(
      db,
      build,
      async () => createPublishedEnvelope([], 1),
      changeReader,
      fence,
    );
    const state = build.syncState as SyncState;
    if (state.delta?.step === "published") {
      break;
    }
  }

  const state = build.syncState as SyncState;
  assert.equal(state.delta?.step, "published");
  assert.equal(attemptNum, 4, "should have made 4 attempts");

  const archivedCount = [...ptvChanges.keys()].filter((k) =>
    k.startsWith("archived:"),
  ).length;
  assert.equal(archivedCount, 105, "union should have accumulated all 105 unique IDs");

  const warnings = getArchivedGapWarnings(build);
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].expected, totalReported);
  assert.equal(warnings[0].observed, 105);
});

void test("archived feed gap tolerance: published feed gaps still fail normally", async () => {
  const archivedIds = Array.from({ length: 100 }, (_, i) => uuid(i + 1));
  const publishedItems = Array.from({ length: 97 }, (_, i) => ({
    contentId: uuid(i + 1),
    languageVersions: { en: { name: `Service ${i}` } },
    organizationContentId: uuid(1000),
    area: { areaType: "WholeCountry" },
  }));
  const duplicates = publishedItems.slice(0, 3);
  const publishedWithDuplicates = [...publishedItems, ...duplicates];

  let build = createInitialBuild("test-published-gap");
  const ptvChanges = new Map<string, MockPtvChange>();
  const db = createMockDb(
    () => build,
    (b) => (build = b),
    ptvChanges,
  );

  const changeReader: ChangeReader = async (_entity, kind, _since, page) => {
    if (kind === "archived") {
      return createArchivedEnvelope(archivedIds, page, 100);
    }
    return {
      page,
      pageSize: 100,
      totalItems: 100,
      totalPages: 1,
      items: publishedWithDuplicates.slice((page - 1) * 100, page * 100),
    };
  };

  let reachedPublishedRetry = false;
  for (let step = 0; step < 30; step++) {
    build = await reconcileResource(
      db,
      build,
      async () => createPublishedEnvelope([], 1),
      changeReader,
      fence,
    );
    const state = build.syncState as SyncState;
    if (state.delta?.step === "archived" && (state.delta?.retries ?? 0) > 0) {
      reachedPublishedRetry = true;
      break;
    }
    if (state.delta?.instability?.feed === "published") {
      reachedPublishedRetry = true;
      break;
    }
  }

  assert.ok(reachedPublishedRetry, "published feed gap should trigger retry/instability");
  assert.equal(getArchivedGapWarnings(build).length, 0);
});

void test("archived feed gap tolerance: inconsistent gaps across retries causes failure", async () => {
  const allIds = Array.from({ length: 200 }, (_, i) => uuid(i + 1));
  let build = createInitialBuild("test-inconsistent-gaps");
  const ptvChanges = new Map<string, MockPtvChange>();
  const db = createMockDb(
    () => build,
    (b) => (build = b),
    ptvChanges,
  );

  let attemptNum = 0;
  const changeReader: ChangeReader = async (_entity, kind, _since, page) => {
    if (kind === "archived") {
      if (page === 1) attemptNum++;
      const totalReported = 200;
      let uniqueCount: number;
      if (attemptNum === 1) uniqueCount = 100;
      else uniqueCount = 195;
      const ids = allIds.slice(0, uniqueCount);
      const dupes = Array.from(
        { length: totalReported - uniqueCount },
        (_, i) => ids[i % uniqueCount],
      );
      return createArchivedEnvelope([...ids, ...dupes], page, totalReported);
    }
    return createPublishedEnvelope([], page);
  };

  let failure: unknown;
  for (let step = 0; step < 100; step++) {
    try {
      build = await reconcileResource(
        db,
        build,
        async () => createPublishedEnvelope([], 1),
        changeReader,
        fence,
      );
    } catch (error) {
      failure = error;
      break;
    }
  }

  assert.ok(failure instanceof PtvReconciliationError);
  assert.equal(failure.ptv?.reason, "unique-count-mismatch");
  assert.equal(attemptNum, 4);
});

void test("archived feed gap tolerance: warnings are deduped per resource/feed", async () => {
  const totalReported = 110;
  const actualUnique = 107;

  // Use connection resource (index 4) since gap tolerance only applies to connection
  let build = createInitialBuild("test-warning-dedupe", 4);
  // Pre-seed with a warning from a previous connection pass
  (build.syncState as SyncState).archivedGapWarnings = [
    {
      resource: "connection",
      feed: "archived",
      page: 2,
      expected: 50,
      observed: 48,
      retryAttempt: 4,
    },
  ];

  const ptvChanges = new Map<string, MockPtvChange>();
  const db = createMockDb(
    () => build,
    (b) => (build = b),
    ptvChanges,
  );

  const ids = Array.from({ length: actualUnique }, (_, i) => uuid(i + 1));
  const dupes = ids.slice(0, totalReported - actualUnique);
  const changeReader: ChangeReader = async (_entity, kind, _since, page) => {
    if (kind === "archived") {
      // Use connection format (isConnection = true)
      return createArchivedEnvelope([...ids, ...dupes], page, totalReported, true);
    }
    return createPublishedEnvelope([], page);
  };

  for (let step = 0; step < 100; step++) {
    build = await reconcileResource(
      db,
      build,
      async () => createPublishedEnvelope([], 1),
      changeReader,
      fence,
    );
    const state = build.syncState as SyncState;
    if (state.delta?.step === "published") {
      break;
    }
  }

  const warnings = getArchivedGapWarnings(build);
  // Should have exactly one warning for connection (the new one replaces the pre-seeded one)
  assert.equal(warnings.length, 1, "should have one warning after dedupe");
  assert.equal(warnings[0].resource, "connection", "should be connection warning");
  assert.equal(warnings[0].expected, 110, "should have new expected value");
  assert.equal(warnings[0].observed, 107, "should have new observed value");
});

void test("archived feed gap tolerance: duplicate page tracking across union retries", async () => {
  const totalReported = 110;
  const uniqueIds = Array.from({ length: 105 }, (_, i) => uuid(i + 1));

  // Use connection resource (index 4) since gap tolerance only applies to connection
  let build = createInitialBuild("test-duplicate-page", 4);
  const ptvChanges = new Map<string, MockPtvChange>();
  const db = createMockDb(
    () => build,
    (b) => (build = b),
    ptvChanges,
  );

  const changeReader: ChangeReader = async (_entity, kind, _since, page) => {
    if (kind === "archived") {
      if (page === 1) {
        // Use connection format (isConnection = true)
        return createArchivedEnvelope(uniqueIds.slice(0, 100), 1, totalReported, true);
      } else {
        const page2Items = [
          ...uniqueIds.slice(100, 105),
          ...uniqueIds.slice(0, 5),
        ];
        return {
          page: 2,
          pageSize: 100,
          totalItems: totalReported,
          totalPages: 2,
          // Use connection format
          items: page2Items.map((id) => ({
            serviceContentId: id,
            serviceChannelContentId: uuid(9999),
          })),
        };
      }
    }
    return createPublishedEnvelope([], page);
  };

  for (let step = 0; step < 100; step++) {
    build = await reconcileResource(
      db,
      build,
      async () => createPublishedEnvelope([], 1),
      changeReader,
      fence,
    );
    const state = build.syncState as SyncState;
    if (state.delta?.step === "published") {
      break;
    }
  }

  const warnings = getArchivedGapWarnings(build);
  assert.equal(warnings.length, 1);
  assert.ok(warnings[0].page >= 1, "should record a valid page number");
  assert.equal(warnings[0].expected, totalReported);
  assert.equal(warnings[0].observed, 105);
});

const drive = async (
  build: PtvBuild,
  db: PrismaClient,
  reader: ChangeReader,
  until: (s: SyncState) => boolean,
  max = 60,
) => {
  for (let i = 0; i < max; i++) {
    build = await reconcileResource(
      db,
      build,
      async () => createPublishedEnvelope([], 1),
      reader,
      fence,
    );
    if (until(build.syncState as SyncState)) break;
  }
  return build;
};

void test("REPRO A2: total-changed on final archived page (unique==first total) must retry", async () => {
  const ids = Array.from({ length: 150 }, (_, i) => uuid(i + 1));
  let build = createInitialBuild("repro-a2");
  const changes = new Map<string, MockPtvChange>();
  const db = createMockDb(
    () => build,
    (b) => (build = b),
    changes,
  );
  let attempts = 0;
  const reader: ChangeReader = async (_e, kind, _s, page) => {
    if (kind === "archived") {
      if (page === 1) attempts++;
      const list =
        attempts === 1 && page === 2 ? [uuid(999), ...ids] : ids;
      return {
        page,
        pageSize: 100,
        totalItems: list.length,
        totalPages: 2,
        items: list
          .slice((page - 1) * 100, page * 100)
          .map((contentId) => ({ contentId })),
      };
    }
    return createPublishedEnvelope([], page);
  };
  build = await drive(
    build,
    db,
    reader,
    (s) => s.delta?.step === "remove" || (s.delta?.archivedRetries ?? 0) > 0,
  );
  const s = build.syncState as SyncState;
  assert.notEqual(
    s.delta?.step,
    "remove",
    "unstable archived pass should not reach remove step",
  );
  assert.ok(
    (s.delta?.archivedRetries ?? 0) > 0 || s.delta?.instability,
    "should retry or have instability",
  );
});

void test("REPRO B: IDs truly skipped by offset shift are recovered by union", async () => {
  const ids = Array.from({ length: 150 }, (_, i) => uuid(i + 1));
  let build = createInitialBuild("repro-b");
  const changes = new Map<string, MockPtvChange>();
  const db = createMockDb(
    () => build,
    (b) => (build = b),
    changes,
  );
  let attempts = 0;
  const reader: ChangeReader = async (_e, kind, _s, page) => {
    if (kind === "archived") {
      if (page === 1) attempts++;
      let pageIds = ids.slice((page - 1) * 100, page * 100);
      if (attempts === 1 && page === 2) pageIds = ids.slice(93, 143);
      return {
        page,
        pageSize: 100,
        totalItems: 150,
        totalPages: 2,
        items: pageIds.map((contentId) => ({ contentId })),
      };
    }
    return createPublishedEnvelope([], page);
  };
  build = await drive(build, db, reader, (s) => s.delta?.step === "remove");
  const s = build.syncState as SyncState;
  const archived = [...changes.keys()].filter((k) =>
    k.startsWith("archived:"),
  ).length;
  assert.equal(archived, 150, "union should recover all 150 IDs");
  assert.equal(s.delta?.step, "remove");
});

void test("REPRO C: persistent skip of 7 IDs -> tolerated, downstream count tolerates mismatch", async () => {
  const ids = Array.from({ length: 150 }, (_, i) => uuid(i + 1));
  // Use connection resource (index 4) since gap tolerance only applies to connection
  let build = createInitialBuild("repro-c", 4);
  const changes = new Map<string, MockPtvChange>();
  const db = createMockDb(
    () => build,
    (b) => (build = b),
    changes,
  );
  let attemptCount = 0;
  const reader: ChangeReader = async (_e, kind, _s, page) => {
    if (kind === "archived") {
      if (page === 1) attemptCount++;
      const pageIds =
        page === 2 ? ids.slice(93, 143) : ids.slice(0, 100);
      return {
        page,
        pageSize: 100,
        totalItems: 150,
        totalPages: 2,
        // Use connection format
        items: pageIds.map((contentId) => ({
          serviceContentId: contentId,
          serviceChannelContentId: uuid(9999),
        })),
      };
    }
    return createPublishedEnvelope([], page);
  };
  build = await drive(build, db, reader, (s) => s.delta?.step === "remove");
  const s = build.syncState as SyncState;
  const archived = [...changes.keys()].filter((k) =>
    k.startsWith("archived:"),
  ).length;
  assert.equal(archived, 143, "only 143 unique IDs should be in inbox");
  assert.equal(s.delta?.step, "remove");
  assert.equal(s.delta?.toleratedArchivedGap, 7, "should carry forward tolerated gap");
  assert.equal(attemptCount, 4, "should have made 4 archived feed attempts");
  const warnings = getArchivedGapWarnings(build);
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].expected, 150);
  assert.equal(warnings[0].observed, 143);
});

void test("archived feed: negative gap (union > total) triggers fresh retry", async () => {
  const ids = Array.from({ length: 150 }, (_, i) => uuid(i + 1));
  let build = createInitialBuild("test-negative-gap");
  const changes = new Map<string, MockPtvChange>();
  const db = createMockDb(
    () => build,
    (b) => (build = b),
    changes,
  );
  let attempts = 0;
  const reader: ChangeReader = async (_e, kind, _s, page) => {
    if (kind === "archived") {
      if (page === 1) attempts++;
      if (attempts === 1) {
        return {
          page,
          pageSize: 100,
          totalItems: 160,
          totalPages: 2,
          items: [...ids, ...ids.slice(0, 10)]
            .slice((page - 1) * 100, page * 100)
            .map((contentId) => ({ contentId })),
        };
      }
      return {
        page,
        pageSize: 100,
        totalItems: 150,
        totalPages: 2,
        items: ids.slice((page - 1) * 100, page * 100).map((contentId) => ({ contentId })),
      };
    }
    return createPublishedEnvelope([], page);
  };
  build = await drive(
    build,
    db,
    reader,
    (s) => s.delta?.step === "published" || s.delta?.step === "remove",
  );
  const s = build.syncState as SyncState;
  assert.ok(attempts >= 2, "should have retried after negative gap");
  assert.ok(
    s.delta?.step === "published" || s.delta?.step === "remove",
    "should proceed past archived",
  );
});

const runUntil = async (
  build: PtvBuild,
  db: PrismaClient,
  reader: ChangeReader,
  max: number,
): Promise<{ build: PtvBuild; steps: number; outcome: string }> => {
  let steps = 0;
  try {
    for (; steps < max; steps++) {
      build = await reconcileResource(
        db,
        build,
        async () => createPublishedEnvelope([], 1),
        reader,
        fence,
      );
      if ((build.syncState as SyncState).delta?.step === "remove")
        return { build, steps, outcome: "remove" };
    }
    return { build, steps, outcome: "still-looping" };
  } catch (e) {
    return {
      build,
      steps,
      outcome:
        "threw " +
        (e as Error).message +
        " " +
        JSON.stringify((e as { ptv?: unknown }).ptv ?? null),
    };
  }
};

void test("REPRO A2-full: one transient archived shift then clean feed must recover", async () => {
  const ids = Array.from({ length: 150 }, (_, i) => uuid(i + 1));
  let build = createInitialBuild("a2full");
  const db = createMockDb(
    () => build,
    (b) => (build = b),
    new Map(),
  );
  let attempts = 0;
  const reader: ChangeReader = async (_e, kind, _s, page) => {
    if (kind === "archived") {
      if (page === 1) attempts++;
      const list = attempts === 1 && page === 2 ? [uuid(999), ...ids] : ids;
      return {
        page,
        pageSize: 100,
        totalItems: list.length,
        totalPages: 2,
        items: list
          .slice((page - 1) * 100, page * 100)
          .map((contentId) => ({ contentId })),
      };
    }
    return createPublishedEnvelope([], page);
  };
  const r = await runUntil(build, db, reader, 100);
  assert.equal(r.outcome, "remove", "should recover and reach remove step");
  assert.ok(attempts >= 2, "should have retried at least once");
});

void test("REPRO D: persistent archived gap + always-unstable published feed must exhaust", async () => {
  const ids = Array.from({ length: 150 }, (_, i) => uuid(i + 1));
  const pub = Array.from({ length: 2 }, (_, i) => ({
    contentId: uuid(5000 + i),
    languageVersions: { en: { name: `S${i}` } },
    organizationContentId: uuid(1000),
    area: { areaType: "WholeCountry" },
  }));
  let build = createInitialBuild("d");
  const db = createMockDb(
    () => build,
    (b) => (build = b),
    new Map(),
  );
  let archivedPasses = 0;
  const reader: ChangeReader = async (_e, kind, _s, page) => {
    if (kind === "archived") {
      if (page === 1) archivedPasses++;
      const pageIds = page === 2 ? ids.slice(93, 143) : ids.slice(0, 100);
      return {
        page,
        pageSize: 100,
        totalItems: 150,
        totalPages: 2,
        items: pageIds.map((contentId) => ({ contentId })),
      };
    }
    // published: duplicate record -> unique-count-mismatch every time
    return {
      page,
      pageSize: 100,
      totalItems: 2,
      totalPages: 1,
      items: [pub[0], pub[0]],
    };
  };
  const r = await runUntil(build, db, reader, 400);
  assert.ok(
    r.outcome.startsWith("threw"),
    "must exhaust retries, got " + r.outcome,
  );
  assert.ok(r.steps < 50, "must terminate quickly, got " + r.steps + " steps");
  assert.ok(archivedPasses > 0, "should have made at least one archived pass");
});
