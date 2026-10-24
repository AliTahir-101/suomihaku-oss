import { classifyPage, selectionVersion } from "./selection";
import { sourcePageLimit } from "../source-storage-policy";
import { createHash, randomUUID } from "node:crypto";
import type { PrismaClient, Prisma } from "@prisma/client";
import { ingestUrl, sourceFor, sources, localIngestion } from "./policy";
export const nodeId = (source: string, url: string) =>
  createHash("sha256")
    .update(source + "\n" + url)
    .digest("hex");
export async function initializeIngestion(db: PrismaClient, selected: readonly (typeof sources)[number][] = sources) {
  localIngestion();
  for (const s of selected) {
    await db.brainIngestSource.upsert({
      where: { id: s.id },
      create: { id: s.id },
      update: {},
    });
    // Explicit reviewed starting pages supplement sitemap discovery. Each still
    // goes through live robots, source policy and extraction checks in the runner.
    if ("seeds" in s) for (const path of s.seeds) {
      const seed = ingestUrl(s.root + path, s, "page");
      if (classifyPage(seed).outcome !== "collect") throw Error("INGEST_SEED_SCOPE");
      await db.brainIngestNode.upsert({where:{id:nodeId(s.id,seed)},
        create:{id:nodeId(s.id,seed),sourceId:s.id,url:seed,kind:"page",depth:0,dueAt:new Date(1)},update:{}});
    }
    const url = s.root + "/robots.txt";
    await db.brainIngestNode.upsert({
      where: { id: nodeId(s.id, url) },
      // Initial work must be claimable even when the app clock leads Postgres slightly.
      create: {
        id: nodeId(s.id, url),
        sourceId: s.id,
        url,
        kind: "robots",
        dueAt: new Date(0),
      },
      update: {},
    });
  }
}
export async function assertClaim(
  tx: Prisma.TransactionClient,
  id: string,
  claim: string,
) {
  const rows = await tx.$queryRaw<
    { id: string }[]
  >`SELECT n."id" FROM "BrainIngestNode" n JOIN "BrainIngestSource" s ON s."id"=n."sourceId" WHERE n."id"=${id} AND n."claim"=${claim} AND n."state"='leased' AND n."leaseUntil">NOW() AND s."enabled"=true FOR UPDATE OF n`;
  if (!rows.length) throw Error("INGEST_LEASE");
}
export async function claimNode(db: PrismaClient) {
  const claim = randomUUID();
  const rows = await db.$queryRaw<
    { id: string }[]
  >`UPDATE "BrainIngestNode" SET "claim"=${claim},"state"='leased',"leaseUntil"=NOW()+INTERVAL '150 seconds',"attempts"="attempts"+1
 WHERE "id"=(SELECT n."id" FROM "BrainIngestNode" n JOIN "BrainIngestSource" s ON s."id"=n."sourceId" WHERE s."enabled"=true AND n."state" IN ('queued','ready','retry','leased') AND n."dueAt"<=NOW() AND (n.kind<>'page' OR ${sourcePageLimit()}::integer IS NULL OR (SELECT count(*) FROM "BrainWebSource")<${sourcePageLimit()} OR EXISTS(SELECT 1 FROM "BrainWebSource" w WHERE w.url=n.url)) AND (n."state"<>'leased' OR n."leaseUntil"<NOW()) ORDER BY n."dueAt",n."id" FOR UPDATE OF n SKIP LOCKED LIMIT 1) RETURNING "id"`;
  return rows[0]
    ? db.brainIngestNode.findUniqueOrThrow({ where: { id: rows[0].id } })
    : null;
}
export async function publishDiscovery(
  db: PrismaClient,
  node: { id: string; claim: string | null; sourceId: string; depth: number },
  entries: { url: string; lastmod: Date | null }[],
  kind: "sitemap" | "page",
  metadata: { etag: string | null; modified: string | null; excluded?: number; keepClaim?: boolean },
  now = new Date(),
) {
  const source = sourceFor(node.sourceId);
  const good = new Map<string, Date | null>();
  let excluded = metadata.excluded ?? 0;
  for (const e of entries) {
    try {
      const u = ingestUrl(e.url, source, kind);
      const old = good.get(u);
      good.set(u, !old || (e.lastmod && e.lastmod > old) ? e.lastmod : old);
    } catch {
      excluded++;
    }
  }
  if (kind === "sitemap" && node.depth >= 4 && good.size)
    throw Error("SITEMAP_DEPTH");
  const decisions = kind === "page" ? [...good].map(([url, hint]) => ({
    id: nodeId(node.sourceId, url), url, lastmod: hint?.toISOString() ?? null, ...classifyPage(url),
  })) : [];
  const deferred = decisions.filter(d => d.outcome === "review");
  for (const d of deferred) good.delete(d.url);
  await db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(747294)`;
      await assertClaim(tx, node.id, node.claim!);
      if (decisions.length) await tx.$executeRaw`INSERT INTO "BrainIngestDecision" (id,"sourceId",url,category,outcome,reason,version,lastmod,"reviewAt")
 SELECT r.id,${node.sourceId},r.url,r.category,r.outcome,r.reason,${selectionVersion},r.lastmod,${new Date(+now+7*86400000)} FROM jsonb_to_recordset(${JSON.stringify(decisions)}::jsonb) AS r(id text,url text,category text,outcome text,reason text,lastmod timestamptz)
 ON CONFLICT ("sourceId",url) DO UPDATE SET lastmod=COALESCE(EXCLUDED.lastmod,"BrainIngestDecision".lastmod), category=EXCLUDED.category,
 outcome=CASE WHEN "BrainIngestDecision".version<>EXCLUDED.version THEN EXCLUDED.outcome ELSE "BrainIngestDecision".outcome END,
 reason=CASE WHEN "BrainIngestDecision".version<>EXCLUDED.version THEN EXCLUDED.reason ELSE "BrainIngestDecision".reason END,version=EXCLUDED.version`;
      const count = await tx.brainIngestNode.count({
        where: { sourceId: node.sourceId },
      });
      // A bounded source inventory; fail atomically rather than silently omit excess URLs.
      // One bound JSON parameter handles a valid 50,000-URL sitemap without
      // exceeding PostgreSQL's bind-parameter limit. Return only the count.
      const matches = good.size
        ? await tx.$queryRaw<{ count: number }[]>`SELECT count(*)::int AS count
 FROM "BrainIngestNode" n
 WHERE n."sourceId"=${node.sourceId}
 AND n."url" IN (SELECT jsonb_array_elements_text(${JSON.stringify([...good.keys()])}::jsonb))`
        : [];
      const existing = matches[0]?.count ?? 0;
      if (count + good.size - existing > 100000)
        throw Error("INGEST_FRONTIER_FULL");
      const records = JSON.stringify(
        [...good].map(([url, hint]) => ({
          id: nodeId(node.sourceId, url),
          url,
          lastmod: hint?.toISOString() ?? null,
        })),
      );
      // Sitemap dates are hints, not permission to shorten failure backoff or
      // re-fetch content already checked after that date. Periodic checks remain due.
      await tx.$executeRaw`INSERT INTO "BrainIngestNode" ("id","sourceId","url","kind","depth","lastmod")
 SELECT r.id,${node.sourceId},r.url,${kind},${Math.min(4, node.depth + 1)},r.lastmod FROM jsonb_to_recordset(${records}::jsonb) AS r(id text,url text,lastmod timestamptz)
 ON CONFLICT ("sourceId","url") DO UPDATE SET
 "dueAt"=CASE WHEN "BrainIngestNode"."state"='ready'
 AND EXCLUDED."lastmod" IS NOT NULL
 AND ("BrainIngestNode"."lastmod" IS NULL OR EXCLUDED."lastmod">"BrainIngestNode"."lastmod")
 AND ("BrainIngestNode"."checkedAt" IS NULL OR EXCLUDED."lastmod">"BrainIngestNode"."checkedAt")
 THEN LEAST("BrainIngestNode"."dueAt",NOW()) ELSE "BrainIngestNode"."dueAt" END,
 "lastmod"=COALESCE(GREATEST("BrainIngestNode"."lastmod",EXCLUDED."lastmod"),"BrainIngestNode"."lastmod")`;
      if (!metadata.keepClaim) await tx.brainIngestNode.update({
        where: { id: node.id },
        data: {
          state: "ready",
          claim: null,
          leaseUntil: null,
          checkedAt: now,
          dueAt: new Date(+now + 86400000),
          error: excluded ? `EXCLUDED_${excluded}` : null,
          etag: metadata.etag,
          modified: metadata.modified,
        },
      });
    },
    { timeout: 30000 },
  );
  return { discovered: good.size, deferred: deferred.length, excluded };
}
export async function finishNode(
  db: PrismaClient,
  node: { id: string; claim: string | null },
  success: boolean,
  error: string | null = null,
  now = new Date(),
) {
  await db.$transaction(async (tx) => {
    await assertClaim(tx, node.id, node.claim!);
    const blocked =
      error !== null &&
      /POLICY|DENIED|REMOVED|NAMESPACE|DEPTH|FRONTIER|SIZE|SCOPE|STORAGE_NOT_APPROVED/.test(
        error,
      );
    await tx.brainIngestNode.update({
      where: { id: node.id },
      data: {
        state: success ? "ready" : blocked ? "blocked" : "retry",
        claim: null,
        leaseUntil: null,
        error,
        ...(success ? { checkedAt: now, indexedAt: now } : {}),
        // Re-rendering the same incomplete/unsupported content every hour wastes
        // browser allowance. Network/provider failures retain the shorter retry.
        dueAt: new Date(
          +now +
            (success
              ? 72
              : /^(SOURCE_|WEB_BYTES$)/.test(error ?? "")
                ? 24
                : 1) *
              3600000,
        ),
      },
    });
  });
}
export async function ingestionState(db: PrismaClient) {
  const counts = await db.$queryRaw<
    {
      sourceId: string;
      kind: string;
      state: string;
      count: bigint;
      indexed: bigint;
      due: bigint;
    }[]
  >`SELECT "sourceId","kind","state",count(*) AS count,count("indexedAt") AS indexed,count(*) FILTER (WHERE state IN ('queued','ready','retry','leased') AND "dueAt"<=NOW() AND (state<>'leased' OR "leaseUntil"<NOW())) AS due FROM "BrainIngestNode" GROUP BY "sourceId","kind","state"`;
  const enabled = await db.brainIngestSource.findMany({
    select: { id: true, enabled: true },
    take: 20,
  });
  const failures = await db.brainIngestNode.findMany({
    where: { error: { not: null } },
    select: { sourceId: true, url: true, error: true, dueAt: true },
    take: 20,
    orderBy: { dueAt: "desc" },
  });
  const budgets = await db.brainBrowserBudget.findMany({
    where: {
      id: {
        startsWith:
          (process.env.CLOUDFLARE_BROWSER_ACCOUNT_ID ?? "unconfigured") + ":",
      },
      startsAt: { lte: new Date() },
      endsAt: { gt: new Date() },
    },
    take: 2,
  });
  const budget = budgets[0];
  const total = budget
    ? await db.brainBrowserReservation.aggregate({
        where: { budgetId: budget.id },
        _sum: { chargedMs: true },
      })
    : null;
  return {
    pageLimit: sourcePageLimit(),
    sources: sources.map((s) => ({
      id: s.id,
      name: s.name,
      enabled: enabled.find((e) => e.id === s.id)?.enabled ?? false,
      counts: counts
        .filter((c) => c.sourceId === s.id)
        .map((c) => ({
          ...c,
          count: Number(c.count),
          indexed: Number(c.indexed),
          due: Number(c.due),
        })),
    })),
    failures,
    budget: budget
      ? {
          startsAt: budget.startsAt,
          endsAt: budget.endsAt,
          limitMs: budget.limitMs,
          chargedMs: budget.baselineMs + (total?._sum.chargedMs ?? 0),
          halted: budget.halted,
        }
      : null,
  };
}
