import { createHash } from "node:crypto";
import type { PtvBuild, Prisma, PrismaClient } from "@prisma/client";
import type { PtvWorkBudget } from "./work-budget";
import {
  PtvReconciliationError,
  type PtvReconciliationDiagnostic,
} from "./reconciliation-diagnostics";
import {
  decodeArchivedPage,
  archivedIdentity,
  decodeNationalPage,
  entities,
  nationalContent,
  type Entity,
} from "./national-contract";
export type ArchivedGapWarning = {
  resource: string;
  feed: "archived";
  page: number;
  expected: number;
  observed: number;
  retryAttempt: number;
};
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
  /** Warnings for tolerated archived feed gaps (deduped by resource/feed). */
  archivedGapWarnings?: ArchivedGapWarning[];
};
export type ChangeReader = (
  entity: Entity,
  kind: "published" | "archived",
  since: Date,
  page: number,
) => Promise<unknown>;
type RecordRow = ReturnType<typeof decodeNationalPage>["records"][number];
export const ptvCaptureMaxAgeMs = 14 * 24 * 3600000;
export const ptvReconciliationSteps = 1;
/** Max fraction of reported total that may be missing due to duplicates in archived feeds. */
export const ptvArchivedGapFraction = 0.05;
/** Absolute cap on missing records tolerated in archived feeds. */
export const ptvArchivedGapMaxRecords = 50;
/** Inbox rows applied per catch-up upsert step. Matches the remove step and
 * the 100-record census pages, and must not exceed the 100-row stored lookup
 * used to detect semantic changes. */
export const ptvUpsertBatch = 100;

/** Extract archived gap warnings from a build's sync state. */
export function getArchivedGapWarnings(
  build: Pick<PtvBuild, "syncState">,
): ArchivedGapWarning[] {
  const state = build.syncState as SyncState | null;
  return state?.archivedGapWarnings ?? [];
}

/** Persisted pre-pair receipts only. Live archive decoding remains strict. */
export function isLegacyConnectionReceipt(value: string) {
  return /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(
    value,
  );
}

export async function recoverLegacyConnections(
  db: PrismaClient,
  build: PtvBuild,
  fence: (tx: Prisma.TransactionClient) => Promise<void>,
) {
  const state = build.syncState as SyncState;
  // Let unfinished earlier resources keep their checkpoint before repairing
  // connections. Also check before publication for already-covered receipts.
  if (
    build.entityIndex < 4 ||
    (build.entityIndex === 5 && (state.index ?? 0) < 4)
  )
    return build;
  return db.$transaction(
    async (tx) => {
      await fence(tx);
      if (
        state.connectionArchives !== undefined &&
        (!Array.isArray(state.connectionArchives) ||
          state.connectionArchives.some(
            (id) => typeof id !== "string" || !isLegacyConnectionReceipt(id),
          ))
      )
        throw Error("PTV_SCHEMA");
      const [legacy] = await tx.$queryRaw<Array<{ found: boolean }>>`
      SELECT EXISTS(SELECT 1 FROM "PtvChange" WHERE "buildId"=${build.id}
        AND entity='connection' AND kind IN ('archived','covered')
        AND "contentId" ~* '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$') AS found`;
      if (!legacy.found && !state.connectionArchives?.length) return build;
      const repairs = (state.repairs?.connection ?? 0) + 1;
      if (repairs > 3)
        throw new PtvReconciliationError({
          reason: "legacy-repair-exhausted",
          resource: "connection",
          feed: "current",
          page: 1,
          attempt: repairs,
        });
      // A fresh census supersedes this connection inbox, including mixed pairs.
      // Other resources and the last published catalogue remain untouched.
      await tx.ptvChange.deleteMany({
        where: { buildId: build.id, entity: "connection" },
      });
      const clean = { ...state };
      delete clean.connectionArchives;
      return tx.ptvBuild.update({
        where: { id: build.id },
        data: {
          entityIndex: 4,
          nextPage: 1,
          expectedTotal: null,
          firstPageHash: null,
          reconciliationPass: repairs,
          errorCode: null,
          syncState: {
            ...clean,
            delta: null,
            phase: "catchup",
            index: 0,
            scanOnly: true,
            unionRepair: false,
            repairs: { ...state.repairs, connection: repairs },
            epochs: {
              ...state.epochs,
              connection: (state.epochs?.connection ?? 1) + 1,
            },
            mismatches: { ...state.mismatches, connection: 0 },
          },
        },
      });
    },
    { maxWait: 10000, timeout: 15000 },
  );
}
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
  /** Published feed retry counter. */
  retries: number;
  /** Archived feed retry counter (separate from published). */
  archivedRetries?: number;
  /** Total retries across all feeds (combined bound to ensure termination). */
  totalRetries?: number;
  /** Freeze each feed's extent; a growing provider must not extend this pass. */
  pageCeiling?: number;
  /** Kept through archived -> published. An unstable inbox is never applied. */
  instability?: PtvReconciliationDiagnostic;
  /** Pages where duplicates were detected in CURRENT attempt only. */
  currentAttemptDuplicatePages?: number[];
  /** Archived feed gap history: [unique count per retry attempt]. */
  archivedGapHistory?: number[];
  /** Tolerated archived gap (carried forward for downstream count check consistency). */
  toleratedArchivedGap?: number;
};
/** Hard limit on total retries across archived+published to guarantee termination. */
const maxTotalRetries = 12;
const initialDelta = (): DeltaState => ({
  step: "archived",
  page: 1,
  changed: false,
  retries: 0,
});
const initialArchivedRetry = (
  archivedRetries: number,
  history: number[],
  totalRetries: number,
  publishedRetries: number,
): DeltaState => ({
  step: "archived",
  page: 1,
  changed: false,
  retries: publishedRetries,
  archivedRetries,
  totalRetries,
  archivedGapHistory: history,
});
// A bounded burst per invocation. Both network and database work
// resume from a checkpoint committed atomically with each inbox/data batch.
export async function reconcileResource(
  db: PrismaClient,
  build: PtvBuild,
  read: (e: Entity, p: number) => Promise<unknown>,
  changes: ChangeReader,
  fence: (tx: Prisma.TransactionClient) => Promise<void>,
  budget?: PtvWorkBudget,
) {
  const index = (build.syncState as SyncState).index ?? 0;
  for (
    let work = 0;
    budget ? budget.startOperation() : work < ptvReconciliationSteps;
    work++
  ) {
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
        ? decodeArchivedPage(entity, part, delta.page)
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
      const retry = async (diagnostic: PtvReconciliationDiagnostic) => {
        const newTotalRetries = (delta.totalRetries ?? 0) + 1;
        if (delta.retries >= 3 || newTotalRetries > maxTotalRetries)
          throw new PtvReconciliationError({
            ...diagnostic,
            attempt: delta.retries + 1,
          });
        await tx.ptvChange.deleteMany({
          where: { ...scope, kind: { in: ["archived", "published"] } },
        });
        return checkpoint({
          ...initialDelta(),
          retries: delta.retries + 1,
          archivedRetries: delta.archivedRetries,
          totalRetries: newTotalRetries,
        });
      };
      const restart = async (fresh = true) => {
        const repairs = (state.repairs?.[entity] ?? 0) + 1;
        if (repairs > 3)
          throw new PtvReconciliationError({
            reason: "resource-repair-exhausted",
            resource: entity,
            feed: "current",
            page: 1,
            attempt: repairs,
          });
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
        // Old checkpoints already have the first total. Never adopt a later,
        // growing response as their bound when resuming after a deployment.
        const total = delta.total ?? decoded.total;
        const pageCeiling =
          delta.pageCeiling ?? Math.max(1, Math.ceil(total / 100));
        let instability = delta.instability;
        const unstable = (
          reason: PtvReconciliationDiagnostic["reason"],
          expected: number,
          observed: number,
        ) => {
          instability ??= {
            reason,
            resource: entity,
            feed: delta.step === "archived" ? "archived" : "published",
            page: delta.page,
            attempt: delta.retries + 1,
            expected,
            observed,
          };
        };
        if (decoded.total !== total)
          unstable("total-changed", total, decoded.total);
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
        const duplicatesOnPage = rows.filter((r) => hashes.has(r.contentId));
        const conflicts = duplicatesOnPage.filter(
          (r) => hashes.get(r.contentId) !== r.fingerprint,
        ).length;
        if (conflicts) unstable("content-changed", 0, conflicts);
        // Track pages where duplicates appeared in CURRENT attempt only.
        const currentAttemptDuplicatePages =
          duplicatesOnPage.length > 0
            ? [...(delta.currentAttemptDuplicatePages ?? []), delta.page]
            : delta.currentAttemptDuplicatePages;
        await tx.ptvChange.createMany({ data: rows, skipDuplicates: true });
        if (delta.page < pageCeiling)
          return checkpoint({
            ...delta,
            page: delta.page + 1,
            total,
            pageCeiling,
            currentAttemptDuplicatePages,
            ...(instability ? { instability } : {}),
          });
        const unique = await tx.ptvChange.count({
          where: { ...scope, kind: delta.step },
        });
        // Handle archived feed gaps with union-based recovery.
        if (delta.step === "archived") {
          const gap = total - unique;
          const archivedRetries = delta.archivedRetries ?? 0;
          const totalRetries = delta.totalRetries ?? 0;
          const gapHistory = [...(delta.archivedGapHistory ?? []), unique];
          // Helper to create archived retry checkpoint (does NOT carry instability).
          const archivedRetryCheckpoint = (
            newArchivedRetries: number,
            history: number[],
          ) =>
            checkpoint(
              initialArchivedRetry(
                newArchivedRetries,
                history,
                totalRetries + 1,
                delta.retries,
              ),
            );
          // Negative gap means union accumulated more than total (record left archived
          // feed between attempts). Treat as total-changed: clear inbox and retry fresh.
          if (gap < 0) {
            if (archivedRetries >= 3 || totalRetries >= maxTotalRetries) {
              throw new PtvReconciliationError({
                reason: "total-changed",
                resource: entity,
                feed: "archived",
                page: delta.page,
                attempt: archivedRetries + 1,
                expected: total,
                observed: unique,
              });
            }
            await tx.ptvChange.deleteMany({
              where: { ...scope, kind: { in: ["archived", "published"] } },
            });
            return archivedRetryCheckpoint(archivedRetries + 1, []);
          }
          // Handle any other instability (total-changed, content-changed) - must retry.
          if (instability) {
            if (archivedRetries >= 3 || totalRetries >= maxTotalRetries)
              throw new PtvReconciliationError({
                ...instability,
                attempt: archivedRetries + 1,
              });
            await tx.ptvChange.deleteMany({
              where: { ...scope, kind: { in: ["archived", "published"] } },
            });
            return archivedRetryCheckpoint(archivedRetries + 1, gapHistory);
          }
          // No instability, check for unique-count gap.
          if (gap > 0) {
            const gapWithinBounds =
              gap <=
              Math.min(
                ptvArchivedGapMaxRecords,
                Math.ceil(total * ptvArchivedGapFraction),
              );
            // Retry with union to try to recover skipped IDs.
            if (archivedRetries < 3 && totalRetries < maxTotalRetries) {
              await tx.ptvChange.deleteMany({
                where: { ...scope, kind: "published" },
              });
              return archivedRetryCheckpoint(archivedRetries + 1, gapHistory);
            }
            // After exhausting retries, check if we can tolerate.
            // Only tolerate for connection resource (service-channel links).
            // Tolerating on service/organization could keep withdrawn items searchable.
            const tolerableResource = entity === "connection";
            const consistentGaps = gapHistory.every(
              (count) =>
                total - count > 0 &&
                total - count <=
                  Math.min(
                    ptvArchivedGapMaxRecords,
                    Math.ceil(total * ptvArchivedGapFraction),
                  ),
            );
            if (tolerableResource && gapWithinBounds && consistentGaps) {
              const warning: ArchivedGapWarning = {
                resource: entity,
                feed: "archived",
                page: currentAttemptDuplicatePages?.length
                  ? currentAttemptDuplicatePages[0]
                  : delta.page,
                expected: total,
                observed: unique,
                retryAttempt: archivedRetries + 1,
              };
              const existingWarnings = (state.archivedGapWarnings ?? []).filter(
                (w) => w.resource !== entity || w.feed !== "archived",
              );
              console.log(
                JSON.stringify({
                  event: "ptv-archived-gap-tolerated",
                  resource: entity,
                  feed: "archived",
                  expected: total,
                  observed: unique,
                  gap,
                  currentAttemptDuplicatePages,
                  retryAttempts: archivedRetries + 1,
                  gapHistory,
                }),
              );
              return checkpoint(
                {
                  ...delta,
                  step: "published",
                  page: 1,
                  total: undefined,
                  pageCeiling: undefined,
                  currentAttemptDuplicatePages: undefined,
                  archivedGapHistory: undefined,
                  archivedRetries: undefined,
                  toleratedArchivedGap: gap,
                },
                { archivedGapWarnings: [...existingWarnings, warning] },
              );
            }
            throw new PtvReconciliationError({
              reason: "unique-count-mismatch",
              resource: entity,
              feed: "archived",
              page: currentAttemptDuplicatePages?.length
                ? currentAttemptDuplicatePages[0]
                : delta.page,
              attempt: archivedRetries + 1,
              expected: total,
              observed: unique,
            });
          }
          // Exact match - proceed to published.
          return checkpoint({
            ...delta,
            step: "published",
            page: 1,
            total: undefined,
            pageCeiling: undefined,
            currentAttemptDuplicatePages: undefined,
            archivedGapHistory: undefined,
            archivedRetries: undefined,
            ...(instability ? { instability } : {}),
          });
        }
        // Published feed - standard handling.
        if (unique !== total) unstable("unique-count-mismatch", total, unique);
        // Finish both bounded feeds before using a restart. No removals or
        // upserts from an unstable resource pass can reach the candidate.
        if (instability) return retry(instability);
        return checkpoint({
          ...delta,
          step: "remove",
          after: undefined,
          total: undefined,
          pageCeiling: undefined,
        });
      }
      if (delta.step === "remove") {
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
        // Old persisted inbox UUIDs cannot safely identify a connection pair.
        if (entity === "connection")
          for (const row of rows)
            archivedIdentity(entity, { contentId: row.contentId });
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
          take: ptvUpsertBatch,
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
          take: ptvUpsertBatch,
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
      if (rounds > 6)
        throw new PtvReconciliationError({
          reason: "verification-rounds-exhausted",
          resource: entity,
          feed: "current",
          page: 1,
          attempt: rounds,
        });
      const count = await tx.ptvEntity.count({ where: scope });
      // If we tolerated missing archived IDs, those records couldn't be removed,
      // so entity count may exceed current.total by that amount. Tolerate it.
      const toleratedGap = delta.toleratedArchivedGap ?? 0;
      const countMismatch = count - current.total;
      const countWithinTolerance =
        countMismatch >= 0 && countMismatch <= toleratedGap && toleratedGap > 0;
      if (count !== current.total && !countWithinTolerance) {
        const mismatches = (state.mismatches?.[entity] ?? 0) + 1;
        if (mismatches >= 3) return restart(count > current.total);
        return checkpoint(null, {
          phase: "catchup",
          mismatches: { ...state.mismatches, [entity]: mismatches },
        });
      }
      if (countWithinTolerance) {
        console.log(
          JSON.stringify({
            event: "ptv-count-mismatch-tolerated",
            resource: entity,
            entityCount: count,
            currentTotal: current.total,
            mismatch: countMismatch,
            toleratedArchivedGap: toleratedGap,
          }),
        );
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
    { maxWait: 10000, timeout: 30000 },
  );
}
