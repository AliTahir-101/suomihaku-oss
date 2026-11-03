import { refreshDiagnostics } from "../refresh-diagnostics";
import { prepareSafety } from "./safety-import";
import { isSafety, safetyKey, safetyTables } from "./safety";
import {
  isEconomy,
  economyKey,
  economyTables,
  economyFixture,
  prepareEconomy,
} from "./economy";
import { managedProviderFetch } from "../provider-addresses";
import { isOrigin, originKey, originTables, prepareOrigins } from "./origins";
import { originFixture } from "./origin-fixtures";
import {
  languageFixture as detailedLanguageFixture,
  prepareLanguages,
} from "./language-import";
import { createHash, randomUUID } from "node:crypto";
import type { Prisma, PrismaClient } from "@prisma/client";
import metadata from "../../../tests/fixtures/statfin/metadata.json";
import fixture from "../../../tests/fixtures/statfin/population-2020-2025.json";
import municipalFixture from "../../../tests/fixtures/statfin/municipalities-2020-2025.json";
import {
  area,
  measure,
  datasetKey,
  plan,
  type PopulationScope,
  type SourceMode,
} from "./catalogue";
import ageFixture from "../../../tests/fixtures/statfin/age-2020-2025.json";
import languageFixture from "../../../tests/fixtures/statfin/language-2020-2025.json";
import { validateDemographics } from "./demographic-validation";
import { canonical, decode } from "./jsonstat";
import { transport } from "./transport";

export type ImportOptions = {
  mode: SourceMode;
  scope?: PopulationScope;
  dryRun?: boolean;
  year?: string;
  job?: { id: string; claim: string };
  read?: (query?: unknown) => Promise<unknown>;
};
export async function importPopulation(
  db: PrismaClient,
  options: ImportOptions,
) {
  if (options.scope && isSafety(options.scope) && options.mode !== "live")
    throw Error("SAFETY_REQUIRES_LIVE_MODE");
  const token = randomUUID(),
    deadline = Date.now() + 120000,
    key =
      options.scope && isSafety(options.scope)
        ? safetyKey(options.scope)
        : options.scope && isEconomy(options.scope)
          ? economyKey(options.scope, options.mode)
          : options.scope && isOrigin(options.scope)
            ? originKey(options.scope, options.year ?? "", options.mode)
            : datasetKey(options.mode, options.scope);
  const acquired = await db.$queryRaw<Array<{ key: string }>>`
    INSERT INTO "ProviderLease" ("key","token","expiresAt","nextCallAt") VALUES ('statfin',${token},NOW()+INTERVAL '150 seconds',NOW())
    ON CONFLICT ("key") DO UPDATE SET "token"=EXCLUDED."token","expiresAt"=EXCLUDED."expiresAt"
    WHERE "ProviderLease"."expiresAt"<=NOW() OR "ProviderLease"."token" IS NULL RETURNING "key"`;
  if (!acquired.length) throw new Error("PROVIDER_BUSY");
  let syncId: string | undefined;
  let streamedId: string | undefined;
  try {
    await db.statisticSync.updateMany({
      where: { status: "running" },
      data: {
        status: "failed",
        errorCode: "LEASE_EXPIRED",
        finishedAt: new Date(),
      },
    });
    const sync = await db.statisticSync.create({
      data: { datasetKey: key, sourceMode: options.mode, status: "running" },
    });
    syncId = sync.id;
    const reserve = async () => {
      const slots = await db.$queryRaw<Array<{ slot: Date }>>`
        UPDATE "ProviderLease" SET "nextCallAt"=GREATEST("nextCallAt",NOW())+INTERVAL '3 seconds'
        WHERE "key"='statfin' AND "token"=${token} AND "expiresAt">NOW()
        RETURNING "nextCallAt"-INTERVAL '3 seconds' AS slot`;
      if (!slots[0]) throw new Error("LEASE_LOST");
      const delay = Math.max(0, slots[0].slot.getTime() - Date.now());
      if (Date.now() + delay >= deadline) throw new Error("RUN_BUDGET");
      if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
    };
    const read =
      options.read ??
      (options.mode === "fixture"
        ? options.scope && isEconomy(options.scope)
          ? economyFixture(options.scope)
          : options.scope && isOrigin(options.scope)
            ? originFixture(options.scope, options.year ?? "")
            : options.scope === "languages"
              ? detailedLanguageFixture
              : async (query?: unknown) =>
                  query
                    ? options.scope === "age"
                      ? ageFixture
                      : options.scope === "language"
                        ? languageFixture
                        : options.scope === "municipalities"
                          ? municipalFixture
                          : fixture
                    : metadata
        : transport(
            reserve,
            deadline,
            await managedProviderFetch(db),
            options.scope && isSafety(options.scope)
              ? safetyTables[options.scope]
              : options.scope && isEconomy(options.scope)
                ? economyTables[options.scope]
                : options.scope && isOrigin(options.scope)
                  ? originTables[options.scope]
                  : options.scope === "languages"
                    ? "11rm"
                    : "11ra",
          ));
    let streamedCount = 0;
    const streamedHash = createHash("sha256").update('{"rows":[');
    const consumeLanguages = async (
      rows: Awaited<ReturnType<typeof prepareLanguages>>["rows"],
    ) => {
      if (!options.dryRun && !streamedId) {
        await db.statisticDataset.upsert({
          where: { key },
          create: { key },
          update: {},
        });
        const staging = await db.statisticVersion.create({
          data: {
            datasetKey: key,
            contentHash: "capture:" + token,
            sourceMode: options.mode,
            sourceUpdatedAt: new Date(0),
            retrievedAt: new Date(),
            metadata: {},
          },
        });
        streamedId = staging.id;
      }
      for (const row of rows) {
        if (streamedCount++) streamedHash.update(",");
        streamedHash.update(canonical(row));
      }
      if (options.dryRun) return;
      for (let i = 0; i < rows.length; i += 2000) {
        if (Date.now() >= deadline) throw Error("RUN_BUDGET");
        const lease = await db.providerLease.findFirst({
          where: { key: "statfin", token, expiresAt: { gt: new Date() } },
        });
        if (!lease) throw Error("LEASE_LOST");
        const batch = rows.slice(i, i + 2000).map((row) => ({
          ...row,
          areaCode: Object.fromEntries(JSON.parse(row.coordinate))[area],
        }));
        await db.$executeRaw`INSERT INTO "StatisticObservation" ("versionId",coordinate,period,"languageCode","areaCode",value,status)
          SELECT ${streamedId},r.coordinate,r.period,r."languageCode",r."areaCode",r.value::numeric,r.status
          FROM jsonb_to_recordset(${JSON.stringify(batch)}::jsonb)
          AS r(coordinate text,period text,"languageCode" text,"areaCode" text,value text,status text)`;
      }
    };
    const decoded =
      options.scope && isSafety(options.scope)
        ? await prepareSafety(read, options.scope)
        : options.scope && isEconomy(options.scope)
          ? await prepareEconomy(read, options.scope)
          : options.scope && isOrigin(options.scope)
            ? await prepareOrigins(read, options.scope, options.year ?? "")
            : options.scope === "languages"
              ? await prepareLanguages(
                  read,
                  options.mode === "live",
                  consumeLanguages,
                )
              : await (async () => {
                  const spec = plan(await read(), options.scope);
                  return decode(
                    await read(spec.query),
                    spec.years,
                    spec.areas,
                    spec.measures,
                  );
                })();
    if (options.scope === "age" || options.scope === "language")
      validateDemographics(decoded.rows, options.scope);
    if (Date.now() >= deadline) throw new Error("RUN_BUDGET");
    const rowCount =
      options.scope === "languages" ? streamedCount : decoded.rows.length;
    const hash =
      options.scope === "languages"
        ? streamedHash
            .update('],"semantic":' + canonical(decoded.semantic) + "}")
            .digest("hex")
        : createHash("sha256")
            .update(
              canonical({ rows: decoded.rows, semantic: decoded.semantic }),
            )
            .digest("hex");
    if (
      streamedId &&
      (await db.statisticObservation.count({
        where: { versionId: streamedId },
      })) !== rowCount
    )
      throw Error("CELL_COUNT");
    const retrievedAt = new Date();
    return await db.$transaction(
      async (tx) => {
        const lease = await tx.$queryRaw<
          Array<{ key: string }>
        >`SELECT "key" FROM "ProviderLease"
        WHERE "key"='statfin' AND "token"=${token} AND "expiresAt">NOW() FOR UPDATE`;
        if (!lease.length) throw new Error("LEASE_LOST");
        if (Date.now() >= deadline) throw new Error("RUN_BUDGET");
        if (options.job) {
          const claims = await tx.$queryRaw<
            Array<{ id: string }>
          >`SELECT "id" FROM "JobRun" WHERE "id"=${options.job.id}
          AND "status"='running' AND "claimToken"=${options.job.claim} AND "leaseUntil">NOW() FOR UPDATE`;
          if (!claims.length) throw new Error("JOB_LEASE_LOST");
        }
        if (options.dryRun) {
          await tx.statisticSync.update({
            where: { id: sync.id },
            data: { status: "dry-run", finishedAt: new Date() },
          });
          return {
            kind: "statistics-import",
            mode: options.mode,
            dryRun: true,
            published: false,
            cells: rowCount,
            hash,
            versionId: null,
          };
        }
        const dataset = await tx.statisticDataset.upsert({
          where: { key },
          create: { key },
          update: {},
        });
        const previous = dataset.currentVersionId
          ? await tx.statisticVersion.findUniqueOrThrow({
              where: { id: dataset.currentVersionId },
              select: { id: true },
            })
          : null;
        if (previous && streamedId) {
          const missing = await tx.$queryRaw<
            Array<{ missing: boolean }>
          >`SELECT EXISTS (
            (SELECT coordinate FROM "StatisticObservation" WHERE "versionId"=${previous.id})
            EXCEPT
            (SELECT coordinate FROM "StatisticObservation" WHERE "versionId"=${streamedId})) AS missing`;
          if (missing[0]?.missing) throw Error("PERIOD_REMOVED");
        } else if (previous) {
          const coordinates = new Set(
            decoded.rows.map((row) => row.coordinate),
          );
          const old = await tx.statisticObservation.findMany({
            where: { versionId: previous.id },
            select: { coordinate: true },
          });
          if (old.some((row) => !coordinates.has(row.coordinate)))
            throw Error("PERIOD_REMOVED");
        }
        let version = await tx.statisticVersion.findUnique({
          where: {
            datasetKey_contentHash: { datasetKey: key, contentHash: hash },
          },
        });
        if (!version && streamedId) {
          version = await tx.statisticVersion.update({
            where: { id: streamedId },
            data: {
              contentHash: hash,
              sourceUpdatedAt: decoded.updated,
              retrievedAt,
              metadata: decoded.semantic as Prisma.InputJsonValue,
            },
          });
        }
        if (!version) {
          version = await tx.statisticVersion.create({
            data: {
              datasetKey: key,
              contentHash: hash,
              sourceMode: options.mode,
              sourceUpdatedAt: decoded.updated,
              retrievedAt,
              metadata: decoded.semantic as Prisma.InputJsonValue,
            },
          });
          for (let i = 0; i < decoded.rows.length; i += 500) {
            await tx.statisticObservation.createMany({
              data: decoded.rows.slice(i, i + 500).map((row) => ({
                ...row,
                versionId: version!.id,
                areaCode: Object.fromEntries(JSON.parse(row.coordinate))[
                  area
                ] as string,
                measureCode: Object.fromEntries(JSON.parse(row.coordinate))[
                  measure
                ] as string,
              })),
            });
          }
        }
        await tx.statisticDataset.update({
          where: { key },
          data: { currentVersionId: version.id, lastCheckedAt: new Date() },
        });
        await tx.statisticSync.update({
          where: { id: sync.id },
          data: {
            status: previous?.id === version.id ? "unchanged" : "published",
            versionId: version.id,
            finishedAt: new Date(),
          },
        });
        return {
          kind: "statistics-import",
          mode: options.mode,
          dryRun: false,
          published: previous?.id !== version.id,
          cells: rowCount,
          hash,
          versionId: version.id,
        };
      },
      { timeout: options.scope && isOrigin(options.scope) ? 60000 : 20000 },
    );
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "statfin-import-failed",
        ...refreshDiagnostics(error),
      }),
    );
    const known = [
      "SCHEMA_CHANGED",
      "GROUP_TOTAL_INVALID",
      "EXACT_JSON_UNSUPPORTED",
      "PERIOD_POLICY",
      "COORDINATE_MISMATCH",
      "UNIT_CHANGED",
      "VALUES_INVALID",
      "CELL_COUNT",
      "STATUS_UNKNOWN",
      "VALUE_INVALID",
      "REVISION_INVALID",
      "INDEX_INVALID",
      "RUN_BUDGET",
      "SOURCE_NETWORK",
      "SOURCE_HTTP",
      "SOURCE_RETRY_EXHAUSTED",
      "SOURCE_DEFERRED",
      "LEASE_LOST",
      "JOB_LEASE_LOST",
      "PERIOD_REMOVED",
    ];
    const code =
      error instanceof Error && known.includes(error.message)
        ? error.message
        : "IMPORT_FAILED";
    if (syncId)
      await db.statisticSync.update({
        where: { id: syncId },
        data: { status: "failed", errorCode: code, finishedAt: new Date() },
      });
    throw new Error(code, { cause: error });
  } finally {
    // Only this invocation's private temporary capture is disposable. Published
    // versions have a real content hash and are never removed here.
    try {
      if (streamedId)
        await db.statisticVersion.deleteMany({
          where: {
            id: streamedId,
            contentHash: "capture:" + token,
            currentFor: null,
          },
        });
    } finally {
      await db.providerLease.updateMany({
        where: { key: "statfin", token },
        data: { token: null, expiresAt: new Date() },
      });
    }
  }
}
