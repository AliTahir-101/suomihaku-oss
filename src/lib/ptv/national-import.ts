import { randomUUID } from "node:crypto";
import type { PrismaClient, Prisma, PtvBuild } from "@prisma/client";
import { ptvTransport } from "./transport";
import {
  decodeNationalPage,
  nationalContent,
  nationalChangesQuery,
  assertNoNationalChanges,
  entities,
  nationalKey,
  nationalQuery,
  type Entity,
} from "./national-contract";
import fixtures from "../../../tests/fixtures/ptv/national.json";
type Options = {
  mode: "fixture" | "live";
  job?: { id: string; claim: string };
  read?: (entity: Entity, page: number) => Promise<unknown>;
  readChanges?: (
    entity: Entity,
    kind: "published" | "archived",
    since: Date,
  ) => Promise<unknown>;
};
export async function importNationalPtv(db: PrismaClient, options: Options) {
  const token = randomUUID(),
    deadline = Date.now() + 110000,
    key = nationalKey(options.mode);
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
    await db.ptvCatalogue.upsert({
      where: { key },
      create: { key },
      update: {},
    });
    let existing = await db.ptvBuild.findFirst({
      where: { catalogueKey: key, status: "staging" },
      orderBy: { startedAt: "desc" },
    });
    if (
      existing &&
      (existing.captureVersion !== 2 ||
        Date.now() - existing.startedAt.getTime() > 24 * 3600000)
    ) {
      await db.ptvBuild.update({
        where: { id: existing.id },
        data: {
          status: "failed",
          errorCode:
            existing.captureVersion !== 2
              ? "PTV_CAPTURE_VERSION"
              : "PTV_CAPTURE_EXPIRED",
        },
      });
      existing = null;
    }
    let build: PtvBuild =
      existing ??
      (await db.ptvBuild.create({
        data: { catalogueKey: key, captureVersion: 2 },
      }));
    buildId = build.id;
    let entity: Entity = entities[build.entityIndex] ?? "connection";
    const reserve = async () => {
      const rows = await db.$queryRaw<
        Array<{ slot: Date }>
      >`UPDATE "ProviderLease" SET "nextCallAt"=GREATEST("nextCallAt",NOW())+INTERVAL '3 seconds' WHERE "key"='ptv' AND "token"=${token} AND "expiresAt">NOW() RETURNING "nextCallAt"-INTERVAL '3 seconds' AS slot`;
      if (!rows[0]) throw Error("PTV_LEASE_LOST");
      const delay = Math.max(0, rows[0].slot.getTime() - Date.now());
      if (Date.now() + delay >= deadline) throw Error("PTV_RUN_BUDGET");
      if (delay) await new Promise((r) => setTimeout(r, delay));
    };
    const transport =
      options.mode === "live" && !options.read
        ? ptvTransport(
            process.env.PTV_API_KEY ?? "",
            reserve,
            deadline,
            fetch,
            (page) => nationalQuery(entity, page),
          )
        : null;
    const read =
      options.read ??
      (options.mode === "fixture"
        ? async (e: Entity) => fixtures[e]
        : async (_e: Entity, p: number) => transport!(p));
    const startedWithCompleteResources = build.entityIndex === entities.length;
    for (
      let work = 0;
      work < 10 && build.entityIndex < entities.length;
      work++
    ) {
      entity = entities[build.entityIndex];
      const page: number = build.nextPage;
      const part = decodeNationalPage(entity, await read(entity, page), page);
      if (build.expectedTotal !== null && part.total !== build.expectedTotal)
        throw Error("PTV_CHANGED_DURING_RUN");
      const last: boolean = page >= part.pages;
      const check = last
        ? decodeNationalPage(entity, await read(entity, 1), 1)
        : null;
      if (check && check.total !== part.total)
        throw Error("PTV_CHANGED_DURING_RUN");
      const records = [...part.records, ...(check?.records ?? [])];
      build = await db.$transaction(
        async (tx) => {
          await fence(tx);
          // Compare before deduplicating: an overlap is safe only if published content agrees.
          const saved = await tx.ptvEntity.findMany({
            where: {
              buildId: build!.id,
              entity,
              contentId: { in: records.map((r) => r.contentId) },
            },
            select: { contentId: true, payload: true },
          });
          const content = new Map(
            saved.map((r) => [r.contentId, nationalContent(r.payload)]),
          );
          for (const record of records) {
            const hash = nationalContent(record.payload);
            if (
              content.has(record.contentId) &&
              content.get(record.contentId) !== hash
            )
              throw Error("PTV_CHANGED_DURING_RUN");
            content.set(record.contentId, hash);
          }
          await tx.ptvEntity.createMany({
            data: records.map((r) => ({ ...r, buildId: build!.id })),
            skipDuplicates: true,
          });
          const checkCount = last || build!.reconciliationPass > 1;
          const uniqueCount = checkCount
            ? await tx.ptvEntity.count({
                where: { buildId: build!.id, entity },
              })
            : 0;
          if (checkCount && uniqueCount > part.total)
            throw Error("PTV_CHANGED_DURING_RUN");
          const complete = checkCount && uniqueCount === part.total;
          if (last && !complete && build!.reconciliationPass >= 3)
            throw Error("PTV_RECONCILIATION_EXHAUSTED");
          return tx.ptvBuild.update({
            where: { id: build!.id },
            data: complete
              ? {
                  entityIndex: build!.entityIndex + 1,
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
                  nextPage: last ? 1 : page + 1,
                  reconciliationPass: last
                    ? build!.reconciliationPass + 1
                    : build!.reconciliationPass,
                  expectedTotal: part.total,
                  firstPageHash: null,
                  errorCode: null,
                },
          });
        },
        { timeout: 15000 },
      );
    }
    if (
      build.entityIndex === entities.length &&
      options.mode === "live" &&
      !startedWithCompleteResources
    ) {
      return {
        kind: "ptv-national",
        pending: true,
        published: false,
        buildId: build.id,
        entity: "verification",
        nextPage: 1,
      };
    }
    if (build.entityIndex === entities.length) {
      // A separate live tick checks publisher change feeds before atomic publication.
      // Never infer completeness from a union count if records were added/archived mid-capture.
      let verificationUrl = nationalQuery("organization", 1);
      const verifyRead =
        options.mode === "live" && (!options.readChanges || !options.read)
          ? ptvTransport(
              process.env.PTV_API_KEY ?? "",
              reserve,
              deadline,
              fetch,
              () => verificationUrl,
            )
          : null;
      for (const resource of entities) {
        entity = resource;
        const current = decodeNationalPage(
          resource,
          await read(resource, 1),
          1,
        );
        if (
          current.total !==
          (build.resourceTotals as Record<string, number>)[resource]
        )
          throw Error("PTV_CHANGED_DURING_RUN");
        const saved = await db.ptvEntity.findMany({
          where: {
            buildId: build.id,
            entity: resource,
            contentId: { in: current.records.map((r) => r.contentId) },
          },
          select: { contentId: true, payload: true },
        });
        const known = new Map(
          saved.map((r) => [r.contentId, nationalContent(r.payload)]),
        );
        if (
          current.records.some(
            (r) => known.get(r.contentId) !== nationalContent(r.payload),
          )
        )
          throw Error("PTV_CHANGED_DURING_RUN");
        for (const kind of ["published", "archived"] as const) {
          verificationUrl = nationalChangesQuery(
            resource,
            kind,
            build.startedAt,
          );
          const changes = options.readChanges
            ? await options.readChanges(resource, kind, build.startedAt)
            : options.mode === "fixture"
              ? {
                  page: 1,
                  pageSize: 100,
                  totalItems: 0,
                  totalPages: 0,
                  items: [],
                }
              : await verifyRead!(1);
          assertNoNationalChanges(changes);
        }
      }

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
              previous.currentBuild?.captureVersion === 2
            ) {
              await tx.ptvBuild.delete({ where: { id: build!.id } });
              return { published: false, buildId: previous.currentBuildId };
            }
          }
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
        { timeout: 40000 },
      );
      return {
        kind: "ptv-national",
        pending: false,
        published: publication.published,
        buildId: publication.buildId,
      };
    }
    return {
      kind: "ptv-national",
      pending: true,
      published: false,
      buildId: build.id,
      entity: entities[build.entityIndex],
      nextPage: build.nextPage,
      expectedTotal: build.expectedTotal,
      reconciliationPass: build.reconciliationPass,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const code =
      error instanceof Error && "code" in error && error.code === "P2002"
        ? "PTV_DUPLICATE"
        : /^PTV_[A-Z_]+$/.test(message)
          ? message
          : "PTV_IMPORT_FAILED";
    if (buildId && code !== "PTV_LEASE_LOST" && code !== "PTV_JOB_LEASE_LOST")
      await db
        .$transaction(async (tx) => {
          await fence(tx);
          await tx.ptvBuild.updateMany({
            where: { id: buildId, status: "staging" },
            data: {
              errorCode: code,
              ...([
                "PTV_CHANGED_DURING_RUN",
                "PTV_DUPLICATE",
                "PTV_RECONCILIATION_EXHAUSTED",
                "PTV_PAGINATION",
                "PTV_COUNT",
                "PTV_SCHEMA",
                "PTV_NAME",
                "PTV_ID",
                "PTV_AREA",
                "PTV_EMPTY",
                "PTV_REMOVAL_REVIEW",
                "PTV_IMPORT_FAILED",
              ].includes(code)
                ? { status: "failed" }
                : {}),
            },
          });
        })
        .catch(() => undefined);
    throw Error(code);
  } finally {
    await db.providerLease.updateMany({
      where: { key: "ptv", token },
      data: { token: null, expiresAt: new Date() },
    });
  }
}
