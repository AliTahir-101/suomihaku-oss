import { refreshDiagnostics } from "../refresh-diagnostics";
import { managedProviderFetch } from "../provider-addresses";
import { createHash, randomUUID } from "node:crypto";
import type { PrismaClient, Prisma } from "@prisma/client";
import { canonical } from "../statistics/jsonstat";
import {
  decodeServicePage,
  ptvKey,
  type PtvMode,
  type ServiceRecord,
} from "./contract";
import { ptvTransport } from "./transport";
import fixture from "../../../tests/fixtures/ptv/services.json";
export type PtvImportOptions = {
  mode: PtvMode;
  dryRun?: boolean;
  job?: { id: string; claim: string };
  read?: (page: number) => Promise<unknown>;
};
export async function importPtv(db: PrismaClient, options: PtvImportOptions) {
  const token = randomUUID(),
    deadline = Date.now() + 120000,
    key = ptvKey(options.mode);
  const lease = await db.$queryRaw<
    Array<{ key: string }>
  >`INSERT INTO "ProviderLease" ("key","token","expiresAt","nextCallAt") VALUES ('ptv',${token},NOW()+INTERVAL '150 seconds',NOW()) ON CONFLICT ("key") DO UPDATE SET "token"=EXCLUDED."token","expiresAt"=EXCLUDED."expiresAt" WHERE "ProviderLease"."expiresAt"<=NOW() OR "ProviderLease"."token" IS NULL RETURNING "key"`;
  if (!lease.length) throw Error("PTV_BUSY");
  let syncId: string | undefined;
  try {
    await db.directorySync.updateMany({
      where: { status: "running" },
      data: {
        status: "failed",
        errorCode: "PTV_LEASE_EXPIRED",
        finishedAt: new Date(),
      },
    });
    const sync = await db.directorySync.create({
      data: { catalogueKey: key, sourceMode: options.mode, status: "running" },
    });
    syncId = sync.id;
    const reserve = async () => {
      const rows = await db.$queryRaw<
        Array<{ slot: Date }>
      >`UPDATE "ProviderLease" SET "nextCallAt"=GREATEST("nextCallAt",NOW())+INTERVAL '3 seconds' WHERE "key"='ptv' AND "token"=${token} AND "expiresAt">NOW() RETURNING "nextCallAt"-INTERVAL '3 seconds' AS slot`;
      if (!rows[0]) throw Error("PTV_LEASE_LOST");
      const delay = Math.max(0, rows[0].slot.getTime() - Date.now());
      if (Date.now() + delay >= deadline) throw Error("PTV_RUN_BUDGET");
      if (delay) await new Promise((r) => setTimeout(r, delay));
    };
    const read =
      options.read ??
      (options.mode === "fixture"
        ? async () => fixture
        : ptvTransport(
            process.env.PTV_API_KEY ?? "",
            reserve,
            deadline,
            await managedProviderFetch(db),
          ));
    const first = decodeServicePage(await read(1), 1),
      records: ServiceRecord[] = [...first.items];
    for (let page = 2; page <= first.totalPages; page++) {
      const part = decodeServicePage(await read(page), page);
      if (
        part.totalItems !== first.totalItems ||
        part.totalPages !== first.totalPages
      )
        throw Error("PTV_CHANGED_DURING_RUN");
      records.push(...part.items);
    }
    const check = decodeServicePage(await read(1), 1);
    if (canonical(check) !== canonical(first))
      throw Error("PTV_CHANGED_DURING_RUN");
    if (
      records.length !== first.totalItems ||
      new Set(records.map((r) => r.contentId)).size !== records.length
    )
      throw Error("PTV_DUPLICATE_OR_MISSING");
    records.sort((a, b) => a.contentId.localeCompare(b.contentId));
    const hash = createHash("sha256")
      .update(canonical({ definition: 1, records }))
      .digest("hex");
    return await db.$transaction(
      async (tx) => {
        const owned = await tx.$queryRaw<
          Array<{ key: string }>
        >`SELECT "key" FROM "ProviderLease" WHERE "key"='ptv' AND "token"=${token} AND "expiresAt">NOW() FOR UPDATE`;
        if (!owned.length) throw Error("PTV_LEASE_LOST");
        if (Date.now() >= deadline) throw Error("PTV_RUN_BUDGET");
        if (options.job) {
          const claim = await tx.$queryRaw<
            Array<{ id: string }>
          >`SELECT "id" FROM "JobRun" WHERE "id"=${options.job.id} AND "status"='running' AND "claimToken"=${options.job.claim} AND "leaseUntil">NOW() FOR UPDATE`;
          if (!claim.length) throw Error("PTV_JOB_LEASE_LOST");
        }
        if (options.dryRun) {
          await tx.directorySync.update({
            where: { id: sync.id },
            data: { status: "dry-run", finishedAt: new Date() },
          });
          return {
            kind: "ptv-import",
            published: false,
            dryRun: true,
            count: records.length,
            hash,
            versionId: null,
          };
        }
        const catalogue = await tx.serviceCatalogue.upsert({
          where: { key },
          create: { key },
          update: {},
          include: { currentVersion: true },
        });
        if (
          catalogue.currentVersion &&
          records.length < catalogue.currentVersion.recordCount * 0.75
        )
          throw Error("PTV_REMOVAL_REVIEW");
        let version = await tx.serviceVersion.findUnique({
          where: {
            catalogueKey_contentHash: { catalogueKey: key, contentHash: hash },
          },
        });
        if (!version) {
          version = await tx.serviceVersion.create({
            data: {
              catalogueKey: key,
              contentHash: hash,
              sourceMode: options.mode,
              recordCount: records.length,
            },
          });
          for (let i = 0; i < records.length; i += 100)
            await tx.serviceRecord.createMany({
              data: records.slice(i, i + 100).map((r) => ({
                ...r,
                versionId: version!.id,
                publishedAt: r.publishedAt ? new Date(r.publishedAt) : null,
                classifications: r.classifications as Prisma.InputJsonValue,
              })),
            });
        }
        await tx.serviceCatalogue.update({
          where: { key },
          data: { currentVersionId: version.id, lastCheckedAt: new Date() },
        });
        const published = catalogue.currentVersionId !== version.id;
        await tx.directorySync.update({
          where: { id: sync.id },
          data: {
            status: published ? "published" : "unchanged",
            versionId: version.id,
            finishedAt: new Date(),
          },
        });
        return {
          kind: "ptv-import",
          published,
          dryRun: false,
          count: records.length,
          hash,
          versionId: version.id,
        };
      },
      { timeout: 15000 },
    );
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "ptv-import-failed",
        ...refreshDiagnostics(error),
      }),
    );
    const allowed = [
      "PTV_SCHEMA",
      "PTV_SCOPE",
      "PTV_PAGINATION",
      "PTV_PAGE_BUDGET",
      "PTV_RUN_BUDGET",
      "PTV_BYTE_BUDGET",
      "PTV_AUTH",
      "PTV_KEY_MISSING",
      "PTV_NETWORK",
      "PTV_HTTP",
      "PTV_RETRY_EXHAUSTED",
      "PTV_DEFERRED",
      "PTV_CHANGED_DURING_RUN",
      "PTV_DUPLICATE_OR_MISSING",
      "PTV_LEASE_LOST",
      "PTV_JOB_LEASE_LOST",
      "PTV_REMOVAL_REVIEW",
    ];
    const code =
      error instanceof Error && allowed.includes(error.message)
        ? error.message
        : "PTV_IMPORT_FAILED";
    if (syncId)
      await db.directorySync.update({
        where: { id: syncId },
        data: { status: "failed", errorCode: code, finishedAt: new Date() },
      });
    throw Error(code, { cause: error });
  } finally {
    await db.providerLease.updateMany({
      where: { key: "ptv", token },
      data: { token: null, expiresAt: new Date() },
    });
  }
}
