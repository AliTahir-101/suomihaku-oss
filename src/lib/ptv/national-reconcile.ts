import type { PtvBuild, Prisma, PrismaClient } from "@prisma/client";
import {
  decodeArchivedPage,
  decodeNationalPage,
  entities,
  nationalContent,
  type Entity,
} from "./national-contract";
export type SyncState = {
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
export async function reconcileResource(
  db: PrismaClient,
  build: PtvBuild,
  read: (e: Entity, p: number) => Promise<unknown>,
  changes: ChangeReader,
  fence: (tx: Prisma.TransactionClient) => Promise<void>,
) {
  const state = build.syncState as SyncState;
  const index = state.index ?? 0,
    entity = entities[index];
  // Replay the whole capture window plus a two-hour visibility/clock buffer.
  // Advancing wall-clock cursors can miss late-visible provider publications.
  const since = new Date(build.startedAt.getTime() - 2 * 3600000);
  const watermark = new Date().toISOString();
  const archived = new Set<string>(),
    published = new Map<string, RecordRow>();
  for (const kind of ["archived", "published"] as const) {
    let expected: number | undefined;
    for (let page = 1; page <= 8; page++) {
      const raw = await changes(entity, kind, since, page);
      const decoded =
        kind === "archived"
          ? decodeArchivedPage(raw, page)
          : decodeNationalPage(entity, raw, page);
      if (expected !== undefined && decoded.total !== expected)
        throw Error("PTV_DELTA_MOVED");
      expected = decoded.total;
      if (decoded.pages > 8) throw Error("PTV_CHANGE_WINDOW_LIMIT");
      if ("ids" in decoded) for (const id of decoded.ids) archived.add(id);
      else
        for (const r of decoded.records) {
          const old = published.get(r.contentId);
          if (
            old &&
            nationalContent(old.payload) !== nationalContent(r.payload)
          )
            throw Error("PTV_DELTA_MOVED");
          published.set(r.contentId, r);
        }
      if (page >= decoded.pages) break;
    }
    if ((kind === "archived" ? archived.size : published.size) !== expected)
      throw Error("PTV_DELTA_MOVED");
  }
  const current = decodeNationalPage(entity, await read(entity, 1), 1);
  return db.$transaction(
    async (tx) => {
      await fence(tx);
      const restart = async (fresh = true) => {
        const repairs = (state.repairs?.[entity] ?? 0) + 1;
        if (repairs > 3) throw Error("PTV_RECONCILIATION_EXHAUSTED");
        return tx.ptvBuild.update({
          where: { id: build.id },
          data: {
            entityIndex: index,
            nextPage: 1,
            expectedTotal: null,
            reconciliationPass: repairs,
            syncState: {
              ...state,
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
              connectionArchives:
                entity === "connection"
                  ? [
                      ...new Set([
                        ...(state.connectionArchives ?? []),
                        ...archived,
                      ]),
                    ]
                  : (state.connectionArchives ?? []),
              since: fresh
                ? { ...state.since, [entity]: watermark }
                : (state.since ?? {}),
            },
          },
        });
      };
      // Archive UUIDs cannot be joined to published service/channel pairs. Never guess.
      // Remember tombstones covered by a subsequent complete census so overlap replay
      // does not repeatedly rescan the same archive event.
      const coveredArchives = new Set(state.connectionArchives ?? []);
      if (
        entity === "connection" &&
        [...archived].some((id) => !coveredArchives.has(id))
      )
        return restart();
      const epoch = state.epochs?.[entity] ?? 1;
      const active = new Map(published);
      for (const r of current.records) active.set(r.contentId, r);
      const removed =
        entity === "connection"
          ? []
          : [...archived].filter((id) => !active.has(id));
      const stored = await tx.ptvEntity.findMany({
        where: {
          buildId: build.id,
          entity,
          contentId: { in: [...active.keys(), ...removed] },
        },
        select: { contentId: true, payload: true },
      });
      const known = new Map(
        stored.map((r) => [r.contentId, nationalContent(r.payload)]),
      );
      const changed =
        removed.some((id) => known.has(id)) ||
        [...active.values()].some(
          (r) => known.get(r.contentId) !== nationalContent(r.payload),
        );
      const rounds =
        (state.rounds ?? 0) + (state.phase === "verify" && changed ? 1 : 0);
      if (rounds > 6) throw Error("PTV_RECONCILIATION_EXHAUSTED");
      if (removed.length)
        await tx.ptvEntity.deleteMany({
          where: {
            buildId: build.id,
            entity,
            contentId: { in: removed },
          },
        });
      await saveRecords(tx, build.id, [...published.values()], epoch);
      // Active search takes precedence over an earlier archive (republished identities).
      await saveRecords(tx, build.id, current.records, epoch);
      const count = await tx.ptvEntity.count({
        where: { buildId: build.id, entity },
      });
      if (count !== current.total) {
        const mismatches = (state.mismatches?.[entity] ?? 0) + 1;
        if (mismatches >= 3) return restart(count > current.total);
        return tx.ptvBuild.update({
          where: { id: build.id },
          data: {
            syncState: {
              ...state,
              phase: "catchup",
              mismatches: { ...state.mismatches, [entity]: mismatches },
            },
          },
        });
      }
      const next = index + 1;
      const repeat = state.phase === "verify" && changed;
      return tx.ptvBuild.update({
        where: { id: build.id },
        data: {
          resourceTotals: {
            ...(build.resourceTotals as Record<string, number>),
            [entity]: count,
          },
          syncState: {
            ...state,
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
