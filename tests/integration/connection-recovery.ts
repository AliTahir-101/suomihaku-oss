import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import fixture from "../fixtures/ptv/national.json";
import { normalizeEntity } from "../../src/lib/ptv/national-contract";
import { recoverConnectionBatch } from "../../src/lib/ptv/recover-connections";
const envelope = (items: unknown[], page: number) => ({
  page,
  pageSize: 100,
  totalItems: items.length,
  totalPages: Math.ceil(items.length / 100),
  items: items.slice((page - 1) * 100, page * 100),
});
export async function verifyConnectionRecovery(db: PrismaClient) {
  const key = "recovery-test";
  await db.ptvCatalogue.create({ data: { key } });
  const source = Array.from({ length: 201 }, (_, i) => ({
    ...fixture.connection.items[0],
    serviceChannelContentId:
      "10000000-0000-4000-8000-" + String(i).padStart(12, "0"),
  }));
  const build = await db.ptvBuild.create({
    data: {
      catalogueKey: key,
      status: "failed",
      errorCode: "PTV_RECONCILIATION_EXHAUSTED",
      entityIndex: 5,
      captureVersion: 3,
      resourceTotals: { connection: 201 },
      syncState: { repairs: { connection: 3 }, epochs: { connection: 3 } },
    },
  });
  const service = normalizeEntity(
    "service",
    fixture.service.items.find(
      (r) => r.contentId === source[0].serviceContentId,
    )!,
  );
  await db.ptvEntity.create({ data: { ...service, buildId: build.id } });
  await db.ptvEntity.createMany({
    data: source
      .filter((_, i) => i !== 150 && i !== 200)
      .map((r) => ({
        ...normalizeEntity("connection", r),
        buildId: build.id,
        scanEpoch: 3,
      })),
  });
  const previousKey = process.env.PTV_API_KEY;
  process.env.PTV_API_KEY = "";
  let interrupted = false;
  await assert.rejects(
    recoverConnectionBatch(db, build.id, async (ids, page) => {
      if (page === 2 && !interrupted) {
        interrupted = true;
        throw Error("PTV_NETWORK");
      }
      assert.ok(ids.length <= 20);
      return envelope(source, page);
    }),
    /PTV_NETWORK/,
  );
  if (previousKey === undefined)
    Reflect.deleteProperty(process.env, "PTV_API_KEY");
  else process.env.PTV_API_KEY = previousKey;
  const checkpoint = await db.ptvBuild.findUniqueOrThrow({
    where: { id: build.id },
  });
  assert.equal(
    (checkpoint.syncState as { connectionRepair: { page: number } })
      .connectionRepair.page,
    2,
  );
  assert.equal(checkpoint.status, "failed");
  const recovered = await recoverConnectionBatch(
    db,
    build.id,
    async (_, page) => envelope(source, page),
  );
  assert.equal(recovered.pending, false);
  assert.equal(
    await db.ptvEntity.count({
      where: { buildId: build.id, entity: "connection" },
    }),
    201,
  );
  const resumed = await db.ptvBuild.findUniqueOrThrow({
    where: { id: build.id },
  });
  assert.equal(resumed.status, "staging");
  assert.equal(resumed.publishedAt, null);
  assert.equal(resumed.startedAt.getTime(), build.startedAt.getTime());
  assert.equal(
    (resumed.syncState as { repairs: { connection: number } }).repairs
      .connection,
    3,
  );
  assert.equal(
    (await db.ptvCatalogue.findUniqueOrThrow({ where: { key } }))
      .currentBuildId,
    null,
  );
  await assert.rejects(
    recoverConnectionBatch(db, build.id, async (_, p) => envelope(source, p)),
    /PTV_RECOVERY_NOT_ELIGIBLE/,
  );
  await db.ptvBuild.update({
    where: { id: build.id },
    data: {
      status: "failed",
      errorCode: "PTV_RECONCILIATION_EXHAUSTED",
      startedAt: new Date(Date.now() - 25 * 3600000),
    },
  });
  await assert.rejects(
    recoverConnectionBatch(db, build.id, async (_, p) => envelope(source, p)),
    /PTV_RECOVERY_NOT_ELIGIBLE/,
  );
  console.log(
    "PASS targeted connection recovery resumes exact checkpoint, preserves age/repair limits and cannot publish",
  );
}
