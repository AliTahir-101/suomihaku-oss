import { managedProviderFetch } from "../provider-addresses";
import { randomUUID } from "node:crypto";
import type { Prisma, PrismaClient } from "@prisma/client";
import { decodeNationalPage, nationalQuery, uuid } from "./national-contract";
import { saveRecords, type SyncState } from "./national-reconcile";
import { ptvTransport } from "./transport";

type Repair = {
  completed?: boolean;
  after?: string;
  services?: string[];
  page: number;
  total?: number;
  pass: number;
  groups: number;
};
type State = SyncState & { connectionRepair?: Repair };
type Reader = (services: string[], page: number) => Promise<unknown>;

/** Explicit recovery of an unpublished, failed candidate. Never relax publication gates. */
export async function recoverConnectionBatch(
  db: PrismaClient,
  buildId: string,
  readOverride?: Reader,
) {
  uuid(buildId);
  const token = randomUUID(),
    deadline = Date.now() + 110000;
  const lease = await db.$queryRaw<
    Array<{ key: string }>
  >`UPDATE "ProviderLease" SET token=${token},"expiresAt"=NOW()+INTERVAL '150 seconds' WHERE key='ptv' AND (token IS NULL OR "expiresAt"<NOW()) RETURNING key`;
  if (!lease.length) throw Error("PTV_BUSY");
  const fence = async (tx: Prisma.TransactionClient) => {
    const owned = await tx.$queryRaw<
      Array<{ key: string }>
    >`SELECT key FROM "ProviderLease" WHERE key='ptv' AND token=${token} AND "expiresAt">NOW() FOR UPDATE`;
    if (!owned.length || Date.now() >= deadline) throw Error("PTV_LEASE_LOST");
  };
  try {
    let build = await db.ptvBuild.findUniqueOrThrow({ where: { id: buildId } });
    const catalogue = await db.ptvCatalogue.findUniqueOrThrow({
      where: { key: build.catalogueKey },
    });
    if (
      build.status !== "failed" ||
      build.errorCode !== "PTV_RECONCILIATION_EXHAUSTED" ||
      build.captureVersion !== 3 ||
      build.entityIndex !== 5 ||
      catalogue.currentBuildId === build.id ||
      Date.now() - build.startedAt.getTime() > 24 * 3600000 ||
      (await db.ptvBuild.count({
        where: { catalogueKey: build.catalogueKey, status: "staging" },
      }))
    )
      throw Error("PTV_RECOVERY_NOT_ELIGIBLE");
    const scope = { buildId, entity: "connection" };
    const expected = (build.resourceTotals as Record<string, number>)
      .connection;
    if (!Number.isSafeInteger(expected) || expected <= 0)
      throw Error("PTV_COUNT");
    let services: string[] = [];
    const transport = readOverride
      ? null
      : ptvTransport(
          process.env.PTV_API_KEY ?? "",
          async () => {
            const rows = await db.$queryRaw<
              Array<{ slot: Date }>
            >`UPDATE "ProviderLease" SET "nextCallAt"=GREATEST("nextCallAt",NOW())+INTERVAL '3 seconds' WHERE key='ptv' AND token=${token} AND "expiresAt">NOW() RETURNING "nextCallAt"-INTERVAL '3 seconds' AS slot`;
            if (!rows[0]) throw Error("PTV_LEASE_LOST");
            const delay = Math.max(0, rows[0].slot.getTime() - Date.now());
            if (Date.now() + delay >= deadline) throw Error("PTV_RUN_BUDGET");
            if (delay) await new Promise((r) => setTimeout(r, delay));
          },
          deadline,
          await managedProviderFetch(db),
          (page) => {
            const url = nationalQuery("connection", page);
            for (const id of services)
              url.searchParams.append("serviceContentIds", id);
            return url;
          },
        );
    const read = async (ids: string[], page: number) => {
      services = ids;
      const part = decodeNationalPage(
        "connection",
        await (readOverride ? readOverride(ids, page) : transport!(page)),
        page,
      );
      if (ids.length && part.records.some((r) => !ids.includes(r.serviceId!)))
        throw Error("PTV_REPAIR_SCOPE");
      return part;
    };
    for (let work = 0; work < 8; work++) {
      const state = build.syncState as State;
      const repair = state.connectionRepair ?? { page: 1, pass: 1, groups: 0 };
      const count = await db.ptvEntity.count({ where: scope });
      if (count > expected) throw Error("PTV_REPAIR_REMOVAL_REVIEW");
      if (count === expected) {
        const current = await read([], 1);
        if (current.total !== expected) throw Error("PTV_REPAIR_SOURCE_MOVED");
        await db.$transaction(async (tx) => {
          await fence(tx);
          // Preserve repair limits, capture age and all original records. Normal catch-up
          // and no-op replay must still succeed before the importer can publish.
          await tx.ptvBuild.update({
            where: { id: buildId },
            data: {
              status: "staging",
              errorCode: null,
              syncState: {
                ...state,
                delta: null,
                phase: "catchup",
                index: 0,
                mismatches: { ...state.mismatches, connection: 0 },
                connectionRepair: { ...repair, completed: true },
              },
            },
          });
        });
        return {
          pending: false,
          buildId,
          recovered: true,
          count,
          groups: repair.groups,
        };
      }
      if (repair.groups >= 2000) throw Error("PTV_REPAIR_BUDGET");
      let ids = repair.services;
      if (!ids) {
        const group = await db.ptvEntity.findMany({
          where: {
            buildId,
            entity: "service",
            ...(repair.after ? { contentId: { gt: repair.after } } : {}),
          },
          select: { contentId: true },
          orderBy: { contentId: "asc" },
          take: 20,
        });
        ids = group.map((r) => r.contentId);
        if (!ids.length) throw Error("PTV_REPAIR_UNRESOLVED");
      }
      const part = await read(ids, repair.page);
      if (repair.total !== undefined && repair.total !== part.total)
        throw Error("PTV_REPAIR_SOURCE_MOVED");
      build = await db.$transaction(async (tx) => {
        await fence(tx);
        const groupScope = { ...scope, serviceId: { in: ids! } };
        const before = await tx.ptvEntity.count({ where: groupScope });
        if (before > part.total) throw Error("PTV_REPAIR_REMOVAL_REVIEW");
        if (before < part.total)
          await saveRecords(
            tx,
            buildId,
            part.records,
            state.epochs?.connection ?? 1,
          );
        const after = await tx.ptvEntity.count({ where: groupScope });
        let next: Repair;
        if (after === part.total)
          next = {
            after: ids!.at(-1),
            page: 1,
            pass: 1,
            groups: repair.groups + 1,
          };
        else if (repair.page < part.pages)
          next = {
            ...repair,
            services: ids,
            page: repair.page + 1,
            total: part.total,
          };
        else if (repair.pass < 2)
          next = {
            ...repair,
            services: ids,
            page: 1,
            total: part.total,
            pass: repair.pass + 1,
          };
        else throw Error("PTV_REPAIR_PARTITION_INCOMPLETE");
        return tx.ptvBuild.update({
          where: { id: buildId },
          data: { syncState: { ...state, connectionRepair: next } },
        });
      });
    }
    const count = await db.ptvEntity.count({ where: scope });
    return {
      pending: true,
      buildId,
      count,
      expected,
      remaining: expected - count,
      groups: (build.syncState as State).connectionRepair?.groups,
    };
  } finally {
    await db.$executeRaw`UPDATE "ProviderLease" SET token=NULL,"expiresAt"=NOW() WHERE key='ptv' AND token=${token}`;
  }
}
