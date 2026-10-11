import { createHash } from "node:crypto";
import type { PtvBuild, Prisma, PrismaClient } from "@prisma/client";
import {
  decodeArchivedPage,
  decodeNationalPage,
  entities,
  nationalContent,
  type Entity,
} from "./national-contract";
export type SyncState = {
  delta?: DeltaState | null;
  since?: Record<string, string>;
  connectionArchives?: string[];
  epochs?: Record<string, number>;
  repairs?: Record<string, number>;
  index?: number;
  phase?: "catchup" | "verify";
  rounds?: number;
  scanOnly?: boolean;
  unionRepair?: boolean;
  mismatches?: Record<string, number>;
};
export type ChangeReader = (
  entity: Entity,
  kind: "published" | "archived",
  since: Date,
  page: number,
) => Promise<unknown>;
type RecordRow = ReturnType<typeof decodeNationalPage>["records"][number];
export async function saveRecords(
  tx: Prisma.TransactionClient,
  buildId: string,
  records: RecordRow[],
  epoch: number,
) {
  if (!records.length) return;
  const saved = await tx.ptvEntity.findMany({
    where: {
      buildId,
      entity: records[0].entity,
      contentId: { in: records.map((r) => r.contentId) },
    },
    select: { contentId: true, payload: true },
  });
  const known = new Map(
    saved.map((r) => [r.contentId, nationalContent(r.payload)]),
  );
  await tx.ptvEntity.createMany({
    data: records.map((r) => ({ ...r, buildId, scanEpoch: epoch })),
    skipDuplicates: true,
  });
  for (const r of records)
    if (
      known.has(r.contentId) &&
      known.get(r.contentId) !== nationalContent(r.payload)
    )
      await tx.ptvEntity.update({
        where: {
          buildId_entity_contentId: {
            buildId,
            entity: r.entity,
            contentId: r.contentId,
          },
        },
        data: { ...r, scanEpoch: epoch },
      });
  await tx.ptvEntity.updateMany({
    where: {
      buildId,
      entity: records[0].entity,
      contentId: { in: records.map((r) => r.contentId) },
    },
    data: { scanEpoch: epoch },
  });
}
type DeltaState = {
  step: "archived" | "published" | "remove" | "upsert" | "current";
  page: number;
  total?: number;
  after?: string;
  changed: boolean;
  retries: number;
};
const initialDelta = (): DeltaState => ({
  step: "archived",
  page: 1,
  changed: false,
  retries: 0,
});
// At most eight bounded operations per lease. Both network and database work
// resume from a checkpoint committed atomically with each inbox/data batch.
export async function reconcileResource(
  db: PrismaClient,
  build: PtvBuild,
  read: (e: Entity, p: number) => Promise<unknown>,
  changes: ChangeReader,
  fence: (tx: Prisma.TransactionClient) => Promise<void>,
) {
  const index = (build.syncState as SyncState).index ?? 0;
  for (let work = 0; work < 8; work++) {
    build = await reconcileStep(db, build, read, changes, fence);
    if (
      build.entityIndex !== entities.length ||
      (build.syncState as SyncState).index !== index
    )
      break;
  }
  return build;
}
async function reconcileStep(
  db: PrismaClient,
  build: PtvBuild,
  read: (e: Entity, p: number) => Promise<unknown>,
  changes: ChangeReader,
  fence: (tx: Prisma.TransactionClient) => Promise<void>,
) {
  const state = build.syncState as SyncState;
  const index = state.index ?? 0,
    entity = entities[index];
  const delta = state.delta ?? initialDelta();
  const scope = { buildId: build.id, entity };
  const since = new Date(build.startedAt.getTime() - 2 * 3600000);
  const watermark = new Date().toISOString();
  const part =
    delta.step === "archived" || delta.step === "published"
      ? await changes(entity, delta.step, since, delta.page)
      : null;
  const decoded =
    part === null
      ? null
      : delta.step === "archived"
        ? decodeArchivedPage(part, delta.page)
        : decodeNationalPage(entity, part, delta.page);
  const current =
    delta.step === "current"
      ? decodeNationalPage(entity, await read(entity, 1), 1)
      : null;
  return db.$transaction(
    async (tx) => {
      await fence(tx);
      const checkpoint = (
        next: DeltaState | null,
        extra: Partial<SyncState> = {},
      ) =>
        tx.ptvBuild.update({
          where: { id: build.id },
          data: {
            syncState: { ...state, ...extra, delta: next },
            errorCode: null,
          },
        });
      // Clear only this resource's temporary inbox, preserving archive receipts.
      if (!state.delta)
        await tx.ptvChange.deleteMany({
          where: { ...scope, kind: { in: ["archived", "published"] } },
        });
      const retry = async () => {
        if (delta.retries >= 3) throw Error("PTV_RECONCILIATION_EXHAUSTED");
        await tx.ptvChange.deleteMany({
          where: { ...scope, kind: { in: ["archived", "published"] } },
        });
        return checkpoint({ ...initialDelta(), retries: delta.retries + 1 });
      };
      const restart = async (fresh = true) => {
        const repairs = (state.repairs?.[entity] ?? 0) + 1;
        if (repairs > 3) throw Error("PTV_RECONCILIATION_EXHAUSTED");
        if (entity === "connection") {
          // Archive UUIDs do not identify active service/channel pairs. A complete
          // census covers these receipts; never guess which relationship to delete.
          await tx.$executeRaw`INSERT INTO "PtvChange" ("buildId",entity,kind,"contentId",fingerprint,record)
          SELECT "buildId",entity,'covered',"contentId",fingerprint,record FROM "PtvChange"
          WHERE "buildId"=${build.id} AND entity=${entity} AND kind='archived'
          ON CONFLICT DO NOTHING`;
        }
        return tx.ptvBuild.update({
          where: { id: build.id },
          data: {
            entityIndex: index,
            nextPage: 1,
            expectedTotal: null,
            reconciliationPass: repairs,
            syncState: {
              ...state,
              delta: null,
              phase: "catchup",
              index: 0,
              scanOnly: true,
              unionRepair: !fresh,
              repairs: { ...state.repairs, [entity]: repairs },
              mismatches: { ...state.mismatches, [entity]: 0 },
              epochs: {
                ...state.epochs,
                [entity]: (state.epochs?.[entity] ?? 1) + (fresh ? 1 : 0),
              },
              since: fresh
                ? { ...state.since, [entity]: watermark }
                : (state.since ?? {}),
            },
          },
        });
      };
      if (decoded) {
        if (delta.total !== undefined && decoded.total !== delta.total)
          return retry();
        const rows =
          "ids" in decoded
            ? decoded.ids.map((contentId) => ({
                ...scope,
                kind: "archived",
                contentId,
                fingerprint: "",
                record: {},
              }))
            : decoded.records.map((record) => ({
                ...scope,
                kind: "published",
                contentId: record.contentId,
                fingerprint: createHash("sha256")
                  .update(nationalContent(record.payload))
                  .digest("hex"),
                record: record as unknown as Prisma.InputJsonValue,
              }));
        const old = await tx.ptvChange.findMany({
          where: {
            ...scope,
            kind: delta.step,
            contentId: { in: rows.map((r) => r.contentId) },
          },
          select: { contentId: true, fingerprint: true },
          take: 100,
        });
        const hashes = new Map(old.map((r) => [r.contentId, r.fingerprint]));
        if (
          rows.some(
            (r) =>
              hashes.has(r.contentId) &&
              hashes.get(r.contentId) !== r.fingerprint,
          )
        )
          return retry();
        await tx.ptvChange.createMany({ data: rows, skipDuplicates: true });
        if (delta.page < decoded.pages)
          return checkpoint({
            ...delta,
            page: delta.page + 1,
            total: decoded.total,
          });
        if (
          (await tx.ptvChange.count({
            where: { ...scope, kind: delta.step },
          })) !== decoded.total
        )
          return retry();
        if (delta.step === "archived")
          return checkpoint({
            ...delta,
            step: "published",
            page: 1,
            total: undefined,
          });
        return checkpoint({
          ...delta,
          step: "remove",
          after: undefined,
          total: undefined,
        });
      }
      if (delta.step === "remove") {
        if (entity === "connection") {
          // Migrate older protocol-3 receipts without loading the whole inbox.
          if (state.connectionArchives?.length)
            await tx.ptvChange.createMany({
              data: state.connectionArchives.map((contentId) => ({
                ...scope,
                kind: "covered",
                contentId,
                fingerprint: "",
                record: {},
              })),
              skipDuplicates: true,
            });
          const unknown = await tx.$queryRaw<
            Array<{ contentId: string }>
          >`SELECT a."contentId" FROM "PtvChange" a
          WHERE a."buildId"=${build.id} AND a.entity=${entity} AND a.kind='archived'
          AND NOT EXISTS (SELECT 1 FROM "PtvChange" c WHERE c."buildId"=a."buildId" AND c.entity=a.entity AND c.kind='covered' AND c."contentId"=a."contentId") LIMIT 1`;
          if (unknown.length) return restart();
          return checkpoint(
            { ...delta, step: "upsert", after: undefined },
            { connectionArchives: [] },
          );
        }
        const rows = await tx.ptvChange.findMany({
          where: {
            ...scope,
            kind: "archived",
            ...(delta.after ? { contentId: { gt: delta.after } } : {}),
          },
          orderBy: { contentId: "asc" },
          take: 100,
          select: { contentId: true },
        });
        if (!rows.length)
          return checkpoint({ ...delta, step: "upsert", after: undefined });
        const republished = await tx.ptvChange.findMany({
          where: {
            ...scope,
            kind: "published",
            contentId: { in: rows.map((r) => r.contentId) },
          },
          take: 100,
          select: { contentId: true },
        });
        const active = new Set(republished.map((r) => r.contentId));
        const removed = await tx.ptvEntity.deleteMany({
          where: {
            ...scope,
            contentId: {
              in: rows
                .filter((r) => !active.has(r.contentId))
                .map((r) => r.contentId),
            },
          },
        });
        return checkpoint({
          ...delta,
          after: rows.at(-1)!.contentId,
          changed: delta.changed || removed.count > 0,
        });
      }
      const epoch = state.epochs?.[entity] ?? 1;
      const apply = async (records: RecordRow[]) => {
        const stored = await tx.ptvEntity.findMany({
          where: {
            ...scope,
            contentId: { in: records.map((r) => r.contentId) },
          },
          select: { contentId: true, payload: true },
          take: 100,
        });
        const known = new Map(
          stored.map((r) => [r.contentId, nationalContent(r.payload)]),
        );
        const changed = records.some(
          (r) => known.get(r.contentId) !== nationalContent(r.payload),
        );
        await saveRecords(tx, build.id, records, epoch);
        return changed;
      };
      if (delta.step === "upsert") {
        const rows = await tx.ptvChange.findMany({
          where: {
            ...scope,
            kind: "published",
            ...(delta.after ? { contentId: { gt: delta.after } } : {}),
          },
          orderBy: { contentId: "asc" },
          take: 10,
          select: { contentId: true, record: true },
        });
        if (!rows.length)
          return checkpoint({ ...delta, step: "current", after: undefined });
        const changed = await apply(
          rows.map((r) => r.record as unknown as RecordRow),
        );
        return checkpoint({
          ...delta,
          after: rows.at(-1)!.contentId,
          changed: delta.changed || changed,
        });
      }
      if (!current) throw Error("PTV_SCHEMA");
      const changed = (await apply(current.records)) || delta.changed;
      const rounds =
        (state.rounds ?? 0) + (state.phase === "verify" && changed ? 1 : 0);
      if (rounds > 6) throw Error("PTV_RECONCILIATION_EXHAUSTED");
      const count = await tx.ptvEntity.count({ where: scope });
      if (count !== current.total) {
        const mismatches = (state.mismatches?.[entity] ?? 0) + 1;
        if (mismatches >= 3) return restart(count > current.total);
        return checkpoint(null, {
          phase: "catchup",
          mismatches: { ...state.mismatches, [entity]: mismatches },
        });
      }
      const next = index + 1,
        repeat = state.phase === "verify" && changed;
      return tx.ptvBuild.update({
        where: { id: build.id },
        data: {
          resourceTotals: {
            ...(build.resourceTotals as Record<string, number>),
            [entity]: count,
          },
          syncState: {
            ...state,
            delta: null,
            since: { ...state.since, [entity]: watermark },
            mismatches: { ...state.mismatches, [entity]: 0 },
            rounds,
            index: repeat
              ? 0
              : next === entities.length && state.phase !== "verify"
                ? 0
                : next,
            phase: repeat
              ? "catchup"
              : next === entities.length
                ? "verify"
                : (state.phase ?? "catchup"),
          },
          errorCode: null,
        },
      });
    },
    { timeout: 30000 },
  );
}
