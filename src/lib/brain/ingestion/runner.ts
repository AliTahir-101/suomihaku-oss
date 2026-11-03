import { refreshDiagnostics } from "../../refresh-diagnostics";
import { municipalityForUrl, municipalPageSelection } from "./municipal-sources";
import { municipalLinks } from "./municipal-links";
import { recordPageDecision } from "./decisions";
import { sourcePageLimit } from "../source-storage-policy";
import { embeddingRequest } from "../embedding-contract";
import type { PrismaClient, BrainIngestNode } from "@prisma/client";
import { claimNode, publishDiscovery, finishNode, assertClaim } from "./store";
import { localIngestion, sourceFor, ingestUrl } from "./policy";
import { parseSitemap } from "./sitemap";
import {
  readRobots,
  checkRobots,
  safeSourceGet,
  type SourceGet,
} from "./fetch";
import type { WebPage } from "../web-search";
import { prepareSavedPage, currentExtraction } from "../web-cache-policy";
export type IngestDeps = {
  space?: string;
  get: SourceGet;
  pace: (origin: string, delay: number, signal: AbortSignal) => Promise<void>;
  render: (url: string, signal: AbortSignal) => Promise<WebPage>;
  save: (
    page: WebPage,
    signal: AbortSignal,
    guard: { id: string; claim: string },
  ) => Promise<unknown>;
};
export async function ingestionDependencies(): Promise<IngestDeps> {
  const { saveWebPage } = await import("../web-cache");
  const { cloudflareBrowserRead } = await import("../web-browser");
  const { reserveCrawl } = await import("../web-crawl-spacing");
  const { meterBrowser } = await import("./budget");
  return {
    space: embeddingRequest(process.env, ["source"], "document").space,
    get: safeSourceGet,
    pace: (origin, delay, signal) => reserveCrawl(origin, delay, signal, 0),
    save: saveWebPage,
    render: (url, signal) =>
      cloudflareBrowserRead(
        url,
        process.env.CLOUDFLARE_BROWSER_ACCOUNT_ID ?? "",
        process.env.CLOUDFLARE_BROWSER_API_TOKEN ?? "",
        signal,
        () =>
          meterBrowser(
            process.env.CLOUDFLARE_BROWSER_ACCOUNT_ID ?? "",
            "ingestion",
          ),
      ),
  };
}
export async function runIngestionTick(
  db: PrismaClient,
  injected?: IngestDeps,
) {
  localIngestion();
  const node = await claimNode(db);
  if (!node) return { processed: 0 };
  const signal = AbortSignal.timeout(120000);
  try {
    const deps = injected ?? (await ingestionDependencies());
    const result = await processNode(db, node, deps, signal);
    return { processed: 1, ...result, pending: await dueWork(db) };
  } catch (error) {
    const code =
      error instanceof Error && /^[A-Z_0-9]{3,70}$/.test(error.message)
        ? error.message
        : "INGEST_FAILED";
    console.error(JSON.stringify({ event: "refresh-ingestion-node-failed", jobKey: "brain-source-ingestion", errorCode: code, ...refreshDiagnostics(error) }));
    try {
      if (
        node.kind === "page" &&
        /^(INGEST_POLICY|INGEST_ROBOTS_DENIED|SOURCE_STORAGE_NOT_APPROVED)$/.test(
          code,
        )
      ) {
        await db.$transaction(async (tx) => {
          await assertClaim(tx, node.id, node.claim!);
          await tx.brainWebSource.updateMany({
            where: { url: node.url },
            data: { checkedAt: new Date(0) },
          });
        });
      }
      await finishNode(db, node, false, code);
    } catch (recordError) {
      console.error(JSON.stringify({ event: "refresh-ingestion-record-failed", ...refreshDiagnostics(recordError) }));
      /* Lost/paused leases cannot publish or change another worker's state. */
    }
    return { processed: 1, error: code, pending: await dueWork(db) };
  }
}
async function dueWork(db: PrismaClient) {
  const [row] = await db.$queryRaw<
    { pending: boolean }[]
  >`SELECT EXISTS(SELECT 1 FROM "BrainIngestNode" n JOIN "BrainIngestSource" s ON s.id=n."sourceId" WHERE s.enabled AND n.state IN ('queued','ready','retry') AND n."dueAt"<=NOW() AND (n.kind<>'page' OR ${sourcePageLimit()}::integer IS NULL OR (SELECT count(*) FROM "BrainWebSource")<${sourcePageLimit()} OR EXISTS(SELECT 1 FROM "BrainWebSource" w WHERE w.url=n.url))) AS pending`;
  return row.pending;
}
async function processNode(
  db: PrismaClient,
  node: BrainIngestNode,
  deps: IngestDeps,
  signal: AbortSignal,
) {
  const source = sourceFor(node.sourceId);
  if (!["robots", "sitemap", "page"].includes(node.kind))
    throw Error("INGEST_KIND");
  const kind = node.kind as "robots" | "sitemap" | "page";
  const url = ingestUrl(node.url, source, kind);
  if (kind === "page" && municipalPageSelection(url)?.outcome === "review") throw Error("INGEST_PAGE_SCOPE");
  if (kind === "robots") {
    const body = await readRobots(
      source,
      new URL(url).origin,
      signal,
      deps.get,
    );
    const entries = body.split(/\r?\n/).flatMap((l) => {
      const m = l.match(/^sitemap\s*:\s*(\S+)/i);
      return m ? [{ url: m[1], lastmod: null }] : [];
    });
    if (!entries.length)
      entries.push({ url: source.root + "/sitemap.xml", lastmod: null });
    if (entries.length > 40) throw Error("SITEMAP_ENTRY_LIMIT");
    const permitted = entries.filter((e) => {
      try {
        ingestUrl(e.url, source, "sitemap");
        checkRobots(body, e.url);
        return true;
      } catch {
        return false;
      }
    });
    if (!permitted.length) throw Error("INGEST_ROBOTS_DENIED");
    return publishDiscovery(db, node, permitted, "sitemap", {
      etag: null,
      modified: null,
      excluded: entries.length - permitted.length,
    });
  }
  const body = await readRobots(source, new URL(url).origin, signal, deps.get);
  await deps.pace(new URL(url).origin, checkRobots(body, url), signal);
  const old =
    kind === "page"
      ? await db.brainWebSource.findUnique({
          where: { url },
          select: { fingerprint: true, space: true, sections: true },
        })
      : null;
  const currentCopy =
    old &&
    currentExtraction(old.fingerprint, old.sections) &&
    Array.isArray(old.sections) && old.sections.every(s => s && typeof s === "object" && "kind" in s && ["content", "navigation"].includes(String(s.kind))) &&
    (!deps.space || deps.space === old.space);
  const conditional: Record<string, string> = {};
  if (
    (kind === "sitemap" && node.checkedAt) ||
    (kind === "page" && currentCopy)
  ) {
    if (node.etag) conditional["If-None-Match"] = node.etag;
    if (node.modified) conditional["If-Modified-Since"] = node.modified;
  }
  const r = await deps.get(source, url, kind, conditional, signal);
  ingestUrl(r.url, source, kind);
  if (kind === "page" && municipalPageSelection(r.url)?.outcome === "review") throw Error("INGEST_PAGE_SCOPE");
  if (r.status === 304) {
    if (!node.checkedAt || (kind === "page" && !currentCopy))
      throw Error("INGEST_304_WITHOUT_COPY");
    await db.$transaction(async (tx) => {
      await assertClaim(tx, node.id, node.claim!);
      if (kind === "page")
        await tx.brainWebSource.update({
          where: { url },
          data: { checkedAt: new Date() },
        });
      await tx.brainIngestNode.update({
        where: { id: node.id },
        data: {
          state: "ready",
          claim: null,
          leaseUntil: null,
          checkedAt: new Date(),
          error: null,
          dueAt: new Date(Date.now() + (kind === "page" ? 72 : 24) * 3600000),
        },
      });
    });
    // Child sitemaps have their own durable due times and are checked independently.
    return { unchanged: true };
  }
  if ([404, 410].includes(r.status)) {
    if (kind === "page")
      await db.$transaction(async (tx) => {
        await assertClaim(tx, node.id, node.claim!);
        await tx.brainWebSource.updateMany({
          where: { url },
          data: { checkedAt: new Date(0) },
        });
      });
    throw Error("INGEST_REMOVED");
  }
  if (r.status !== 200) throw Error(`INGEST_HTTP_${r.status}`);
  if (kind === "sitemap") {
    const parsed = parseSitemap(r.body);
    const permitted = parsed.entries.filter((e) => {
      try {
        ingestUrl(e.url, source, parsed.kind);
        checkRobots(body, e.url);
        return true;
      } catch {
        return false;
      }
    });
    const result = await publishDiscovery(db, node, permitted, parsed.kind, {
      etag: r.etag,
      modified: r.modified,
      excluded: parsed.entries.length - permitted.length,
    });
    return {
      ...result,
      excluded: result.excluded,
    };
  }
  if (
    /<meta[^>]*(?:noai|nosnippet)/i.test(r.body) ||
    /just a moment|verify you are human|access denied/i.test(r.body)
  )
    throw Error("INGEST_POLICY");
  let page: WebPage = {
    url: r.url,
    html: r.body,
    retrievedAt: new Date().toISOString(),
  };
  let rendered = false;
  try {
    prepareSavedPage(page);
  } catch (e) {
    if (!(e instanceof Error) || e.message !== "SOURCE_INCOMPLETE") throw e;
    page = await deps.render(r.url, signal);
    rendered = true;
    ingestUrl(page.url, source, "page");
    if (municipalPageSelection(page.url)?.outcome === "review") throw Error("INGEST_PAGE_SCOPE");
    prepareSavedPage(page);
  }
  // Discover only after the complete page passes extraction. Discovery and save
  // share the live claim; the usual final update alone releases it.
  const municipal = municipalityForUrl(page.url);
  let links = 0;
  if (municipal && node.depth < 4) {
    const entries = municipalLinks(page.html, page.url, source).filter(e => {
      try { checkRobots(body, e.url); return true; } catch { return false; }
    });
    const discovery = await publishDiscovery(db, node, entries, "page", {etag:null,modified:null,keepClaim:true});
    links = discovery.discovered;
  }
  const decision = await recordPageDecision(db, node, page, r.modified);
  if (!decision.skip) await deps.save(page, signal, { id: node.id, claim: node.claim! });
  await db.$transaction(async (tx) => {
    await assertClaim(tx, node.id, node.claim!);
    await tx.brainIngestNode.update({
      where: { id: node.id },
      data: {
        state: "ready",
        claim: null,
        leaseUntil: null,
        checkedAt: new Date(),
        indexedAt: decision.skip ? null : new Date(),
        error: null,
        // Static validators cannot verify a rendered page's dynamic content.
        etag: rendered ? null : r.etag,
        modified: rendered ? null : r.modified,
        dueAt: new Date(Date.now() + (decision.skip ? 168 : 72) * 3600000),
      },
    });
  });
  return { indexed: !decision.skip, deduplicated: decision.skip, rendered, links, linkDepthLimitReached: !!municipal && node.depth >= 4 };
}
