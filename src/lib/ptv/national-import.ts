import { refreshDiagnostics } from "../refresh-diagnostics";
import { managedProviderFetch } from "../provider-addresses";
import {
  reconcileResource,
  recoverLegacyConnections,
  ptvCaptureMaxAgeMs,
  saveRecords,
  getArchivedGapWarnings,
  type SyncState,
} from "./national-reconcile";
import { randomUUID } from "node:crypto";
import type { PrismaClient, Prisma, PtvBuild } from "@prisma/client";
import { ptvTransport } from "./transport";
import {
  decodeNationalPage,
  nationalChangesQuery,
  entities,
  nationalKey,
  nationalQuery,
  type Entity,
} from "./national-contract";
import fixtures from "../../../tests/fixtures/ptv/national.json";
import { ptvWorkBudget, PtvWorkYield } from "./work-budget";
import { failsPtvStagingBuild, isPtvDbTimeout } from "./db-timeout";
type Options = {
  mode: "fixture" | "live";
  job?: { id: string; claim: string };
  /** A lower bounded burst is useful for checkpoint rehearsals. */
  maxOperations?: number;
  read?: (entity: Entity, page: number) => Promise<unknown>;
  readChanges?: (
    entity: Entity,
    kind: "published" | "archived",
    since: Date,
    page: number,
  ) => Promise<unknown>;
};
export async function importNationalPtv(db: PrismaClient, options: Options) {
  const token = randomUUID(),
    deadline = Date.now() + 110000,
    key = nationalKey(options.mode);
  const workBudget = ptvWorkBudget(deadline, options.maxOperations);
  const owned = await db.$queryRaw<
    Array<{ key: string }>
  >`INSERT INTO "ProviderLease" ("key","token","expiresAt","nextCallAt") VALUES ('ptv',${token},NOW()+INTERVAL '150 seconds',NOW()) ON CONFLICT ("key") DO UPDATE SET "token"=EXCLUDED."token","expiresAt"=EXCLUDED."expiresAt" WHERE "ProviderLease"."expiresAt"<=NOW() OR "ProviderLease"."token" IS NULL RETURNING "key"`;
  if (!owned.length) throw Error("PTV_BUSY");
  let buildId: string | undefined;
  const fence = async (tx: Prisma.TransactionClient) => {
    const rows = await tx.$queryRaw<
      Array<{ key: string }>
    >`SELECT "key" FROM "ProviderLease" WHERE "key"='ptv' AND "token"=${token} AND "expiresAt">NOW() FOR UPDATE`;
    if (!rows.length || Date.now() >= deadline) throw Error("PTV_LEASE_LOST");
    if (options.job) {
      const claims = await tx.$queryRaw<
        Array<{ id: string }>
      >`SELECT "id" FROM "JobRun" WHERE "id"=${options.job.id} AND "claimToken"=${options.job.claim} AND "status"='running' AND "leaseUntil">NOW() FOR UPDATE`;
      if (!claims.length) throw Error("PTV_JOB_LEASE_LOST");
    }
  };
  try {
    let build: PtvBuild = await db.$transaction(
      async (tx) => {
        await fence(tx);
        await tx.ptvCatalogue.upsert({
          where: { key },
          create: { key },
          update: {},
        });
        let existing = await tx.ptvBuild.findFirst({
          where: { catalogueKey: key, status: "staging" },
          orderBy: { startedAt: "desc" },
        });
        if (
          existing &&
          (existing.captureVersion !== 3 ||
            Date.now() - existing.startedAt.getTime() > ptvCaptureMaxAgeMs)
        ) {
          await tx.ptvBuild.update({
            where: { id: existing.id },
            data: {
              status: "failed",
              errorCode:
                existing.captureVersion !== 3
                  ? "PTV_CAPTURE_VERSION"
                  : "PTV_CAPTURE_EXPIRED",
            },
          });
          existing = null;
        }
        return (
          existing ??
          (await tx.ptvBuild.create({
            data: { catalogueKey: key, captureVersion: 3 },
          }))
        );
      },
      { maxWait: 10000, timeout: 15000 },
    );
    buildId = build.id;
    build = await recoverLegacyConnections(db, build, fence);
    let entity: Entity = entities[build.entityIndex] ?? "connection";
    const reserve = async () => {
      const rows = await db.$queryRaw<
        Array<{ slot: Date }>
      >`UPDATE "ProviderLease" SET "nextCallAt"=GREATEST("nextCallAt",NOW())+INTERVAL '3 seconds' WHERE "key"='ptv' AND "token"=${token} AND "expiresAt">NOW() RETURNING "nextCallAt"-INTERVAL '3 seconds' AS slot`;
      if (!rows[0]) throw Error("PTV_LEASE_LOST");
      const delay = Math.max(0, rows[0].slot.getTime() - Date.now());
      if (Date.now() + delay > deadline - 50000) throw new PtvWorkYield();
      if (delay) await new Promise((r) => setTimeout(r, delay));
    };
    const transport =
      options.mode === "live" && !options.read
        ? ptvTransport(
            process.env.PTV_API_KEY ?? "",
            reserve,
            deadline,
            await managedProviderFetch(db),
            (page) => nationalQuery(entity, page),
            workBudget,
          )
        : null;
    const read =
      options.read ??
      (options.mode === "fixture"
        ? async (e: Entity) => fixtures[e]
        : async (e: Entity, p: number) => {
            entity = e;
            return transport!(p);
          });

    let censusWorked = false;
    while (build.entityIndex < entities.length && workBudget.startOperation()) {
      entity = entities[build.entityIndex];
      censusWorked = true;
      const page: number = build.nextPage;
      const part = decodeNationalPage(entity, await read(entity, page), page);

      // Keep this census finite even when the source adds pages mid-pass.
      // On an older checkpoint, its saved total is the conservative boundary.
      // Catch-up and exact current-count checks still reconcile later changes.
      const censusTotal: number = build.expectedTotal ?? part.total;
      const last: boolean = page >= Math.max(1, Math.ceil(censusTotal / 100));
      const records = part.records;
      build = await db.$transaction(
        async (tx) => {
          await fence(tx);
          const sync = build!.syncState as SyncState;
          const epoch = sync.epochs?.[entity] ?? 1;
          await saveRecords(tx, build!.id, records, epoch);
          const complete =
            last ||
            (sync.unionRepair === true &&
              (await tx.ptvEntity.count({
                where: { buildId: build!.id, entity },
              })) === part.total);
          if (complete)
            await tx.ptvEntity.deleteMany({
              where: { buildId: build!.id, entity, scanEpoch: { not: epoch } },
            });
          return tx.ptvBuild.update({
            where: { id: build!.id },
            data: complete
              ? {
                  entityIndex: sync.scanOnly
                    ? entities.length
                    : build!.entityIndex + 1,
                  syncState: {
                    ...sync,
                    epochs: { ...sync.epochs, [entity]: epoch },
                    unionRepair: false,
                    scanOnly: false,
                    phase: "catchup",
                    index: 0,
                  },
                  nextPage: 1,
                  expectedTotal: null,
                  firstPageHash: null,
                  reconciliationPass: 1,
                  resourceTotals: {
                    ...(build!.resourceTotals as Record<string, number>),
                    [entity]: part.total,
                    [entity + ":passes"]: build!.reconciliationPass,
                  },
                  errorCode: null,
                }
              : {
                  syncState: {
                    ...sync,
                    epochs: { ...sync.epochs, [entity]: epoch },
                  },
                  nextPage: last ? 1 : page + 1,
                  reconciliationPass: last
                    ? build!.reconciliationPass + 1
                    : build!.reconciliationPass,
                  expectedTotal: censusTotal,
                  firstPageHash: null,
                  errorCode: null,
                },
          });
        },
        { maxWait: 10000, timeout: 25000 },
      );
    }
    if (build.entityIndex === entities.length && censusWorked)
      return {
        kind: "ptv-national",
        pending: true,
        published: false,
        buildId: build.id,
        entity: "catchup",
        nextPage: 1,
      };
    if (build.entityIndex === entities.length) {
      let verificationUrl = nationalQuery("organization", 1);
      const verifyRead =
        options.mode === "live" && !options.readChanges
          ? ptvTransport(
              process.env.PTV_API_KEY ?? "",
              reserve,
              deadline,
              await managedProviderFetch(db),
              () => verificationUrl,
              workBudget,
            )
          : null;
      if ((build.syncState as SyncState).index !== entities.length)
        build = await reconcileResource(
          db,
          build,
          read,
          async (resource, kind, since, page) => {
            if (options.readChanges)
              return options.readChanges(resource, kind, since, page);
            if (options.mode === "fixture")
              return {
                page,
                pageSize: 100,
                totalItems: 0,
                totalPages: 0,
                items: [],
              };
            verificationUrl = nationalChangesQuery(resource, kind, since, page);
            return verifyRead!(page);
          },
          fence,
          workBudget,
        );
      const sync = build.syncState as SyncState;
      if (
        build.entityIndex !== entities.length ||
        sync.phase !== "verify" ||
        sync.index !== entities.length ||
        !workBudget.canPublish()
      )
        return {
          kind: "ptv-national",
          pending: true,
          published: false,
          buildId: build.id,
          entity:
            build.entityIndex < entities.length
              ? entities[build.entityIndex]
              : (sync.phase ?? "catchup"),
          nextPage: sync.delta?.page ?? build.nextPage,
          reconciliationStep: sync.delta?.step ?? sync.phase,
          // During remove/upsert, nextPage stays at the feed's last page;
          // the inbox cursor and remaining rows show the real progress.
          ...(await inboxProgress(db, build)),
        };

      const publication = await db.$transaction(
        async (tx) => {
          await fence(tx);
          const counts = await tx.ptvEntity.groupBy({
            by: ["entity"],
            where: { buildId: build!.id },
            _count: true,
          });
          if (
            entities.some(
              (e) =>
                !counts.some(
                  (c) =>
                    c.entity === e &&
                    c._count > 0 &&
                    c._count ===
                      (build!.resourceTotals as Record<string, number>)[e],
                ),
            )
          )
            throw Error("PTV_EMPTY");
          const previous = await tx.ptvCatalogue.findUnique({
            where: { key },
            include: { currentBuild: { select: { captureVersion: true } } },
          });
          if (previous?.currentBuildId) {
            const old = await tx.ptvEntity.groupBy({
              by: ["entity"],
              where: { buildId: previous.currentBuildId },
              _count: true,
            });
            if (
              old.some(
                (c) =>
                  (counts.find((n) => n.entity === c.entity)?._count ?? 0) <
                  c._count * 0.75,
              )
            )
              throw Error("PTV_REMOVAL_REVIEW");
          }
          if (previous?.currentBuildId) {
            const changed = await tx.$queryRaw<
              Array<{ changed: boolean }>
            >`SELECT EXISTS(
              SELECT 1 FROM "PtvEntity" n LEFT JOIN "PtvEntity" o
              ON o."buildId"=${previous.currentBuildId} AND o.entity=n.entity AND o."contentId"=n."contentId"
              WHERE n."buildId"=${build!.id} AND (o."contentId" IS NULL OR (n.payload - 'migratedAt') IS DISTINCT FROM (o.payload - 'migratedAt'))
              LIMIT 1) AS changed`;
            const before = await tx.ptvEntity.count({
              where: { buildId: previous.currentBuildId },
            });
            const after = counts.reduce((sum, c) => sum + c._count, 0);
            if (
              !changed[0].changed &&
              before === after &&
              previous.currentBuild?.captureVersion === 3
            ) {
              await tx.ptvBuild.delete({ where: { id: build!.id } });
              return { published: false, buildId: previous.currentBuildId };
            }
          }
          await tx.ptvChange.deleteMany({ where: { buildId: build!.id } });
          await tx.ptvBuild.update({
            where: { id: build!.id },
            data: {
              status: "published",
              publishedAt: new Date(),
              errorCode: null,
            },
          });
          await tx.ptvCatalogue.update({
            where: { key },
            data: { currentBuildId: build!.id },
          });
          return { published: true, buildId: build!.id };
        },
        { maxWait: 10000, timeout: 40000 },
      );
      const warnings = getArchivedGapWarnings(build);
      return {
        kind: "ptv-national",
        pending: false,
        published: publication.published,
        buildId: publication.buildId,
        ...(warnings.length > 0 ? { archivedGapWarnings: warnings } : {}),
      };
    }
    const warnings = getArchivedGapWarnings(build);
    return {
      kind: "ptv-national",
      pending: true,
      published: false,
      buildId: build.id,
      entity: entities[build.entityIndex],
      nextPage: build.nextPage,
      expectedTotal: build.expectedTotal,
      reconciliationPass: build.reconciliationPass,
      ...(warnings.length > 0 ? { archivedGapWarnings: warnings } : {}),
    };
  } catch (error) {
    // Every earlier operation committed its checkpoint. No counter reset or
    // failed job is needed when this invocation runs out of safe headroom.
    if (error instanceof PtvWorkYield && buildId)
      return { kind: "ptv-national", pending: true, published: false, buildId };
    const message = error instanceof Error ? error.message : "";
    // A transaction/statement timeout is a capacity signal. It must not fail
    // the staging build: all earlier checkpoints committed and stay resumable.
    const code =
      error instanceof Error && "code" in error && error.code === "P2002"
        ? "PTV_DUPLICATE"
        : /^PTV_[A-Z_]+$/.test(message)
          ? message
          : isPtvDbTimeout(error)
            ? "PTV_DB_TIMEOUT"
            : "PTV_IMPORT_FAILED";
    if (buildId && code !== "PTV_LEASE_LOST" && code !== "PTV_JOB_LEASE_LOST")
      await db
        .$transaction(
          async (tx) => {
            await fence(tx);
            await tx.ptvBuild.updateMany({
              where: { id: buildId, status: "staging" },
              data: {
                errorCode: code,
                // Unknown and transient codes keep status=staging.
                ...(failsPtvStagingBuild(code) ? { status: "failed" } : {}),
              },
            });
          },
          { maxWait: 10000, timeout: 15000 },
        )
        .catch((recordError: unknown) => {
          console.error(
            JSON.stringify({
              event: "ptv-failure-record-failed",
              ...refreshDiagnostics(recordError),
            }),
          );
        });
    throw Error(code, { cause: error });
  } finally {
    await db.providerLease.updateMany({
      where: { key: "ptv", token },
      data: { token: null, expiresAt: new Date() },
    });
  }
}

/** Read-only progress of the remove/upsert inbox walk for the run result. */
export async function inboxProgress(
  db: Pick<PrismaClient, "ptvChange">,
  build: Pick<PtvBuild, "id" | "syncState" | "entityIndex">,
): Promise<{ deltaAfter?: string; rowsLeft?: number }> {
  const sync = build.syncState as SyncState;
  const step = sync.delta?.step;
  if (
    build.entityIndex !== entities.length ||
    (step !== "remove" && step !== "upsert")
  )
    return {};
  const entity = entities[sync.index ?? 0];
  const after = sync.delta?.after;
  const rowsLeft = await db.ptvChange
    .count({
      where: {
        buildId: build.id,
        entity,
        kind: step === "remove" ? "archived" : "published",
        ...(after ? { contentId: { gt: after } } : {}),
      },
    })
    .catch(() => undefined);
  return {
    ...(after ? { deltaAfter: after } : {}),
    ...(rowsLeft === undefined ? {} : { rowsLeft }),
  };
}
