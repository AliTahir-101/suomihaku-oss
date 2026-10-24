import { sources } from "../../src/lib/brain/ingestion/policy";
import { embeddingRequest } from "../../src/lib/brain/embedding-contract";
import { recordPageDecision } from "../../src/lib/brain/ingestion/decisions";
import { prepareSavedPage } from "../../src/lib/brain/web-cache-policy";
import { sourceFingerprint } from "../../src/lib/brain/web-cache-policy";
import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import {
  initializeIngestion,
  claimNode,
  publishDiscovery,
  nodeId,
  finishNode,
  assertClaim,
} from "../../src/lib/brain/ingestion/store";
import {
  reserveBrowser,
  settleBrowser,
} from "../../src/lib/brain/ingestion/budget";
import {
  MAX_BROWSER_MS,
  BROWSER_RESERVATION_MS,
} from "../../src/lib/brain/ingestion/policy";
import {
  runIngestionTick,
  type IngestDeps,
} from "../../src/lib/brain/ingestion/runner";
export async function verifyBrainIngestion(db: PrismaClient) {
  await initializeIngestion(db);
  await initializeIngestion(db);
  assert.equal(await db.brainIngestNode.count(), sources.reduce((n,s)=>n+1+("seeds" in s?s.seeds.length:0),0));
  await db.brainIngestSource.update({
    where: { id: "kela" },
    data: { enabled: true },
  });
  assert.equal(
    +(
      await db.brainIngestNode.findUniqueOrThrow({
        where: { id: nodeId("kela", "https://www.kela.fi/robots.txt") },
      })
    ).dueAt,
    0,
  );
  const claims = await Promise.all([claimNode(db), claimNode(db)]);
  assert.equal(claims.filter(Boolean).length, 1);
  const root = claims.find(Boolean)!;
  const entry = {
    url: "https://www.kela.fi/sitemap.xml?p_l_id=1",
    lastmod: null,
  };
  await publishDiscovery(db, root, [entry, entry], "sitemap", {
    etag: "v1",
    modified: null,
  });
  assert.equal(
    await db.brainIngestNode.count({ where: { sourceId: "kela" } }),
    2,
  );
  const sm = (await claimNode(db))!;
  assert.equal(sm.kind, "sitemap");
  const urls = ["en", "fi", "sv", "ru"].map(
    (l) => `https://www.kela.fi/${l}/ingestion-fixture`,
  );
  await publishDiscovery(
    db,
    sm,
    urls.map((url) => ({ url, lastmod: new Date("2026-10-01T00:00:00Z") })),
    "page",
    { etag: "v1", modified: null },
  );
  const page = (await claimNode(db))!;
  await db.brainIngestNode.update({
    where: { id: page.id },
    data: { leaseUntil: new Date(0) },
  });
  const replacement = (await claimNode(db))!;
  assert.equal(replacement.id, page.id);
  assert.notEqual(replacement.claim, page.claim);
  await assert.rejects(
    db.$transaction((tx) => assertClaim(tx, page.id, page.claim!)),
    /INGEST_LEASE/,
  );
  await finishNode(db, replacement, true);
  const future = new Date(Date.now() + 86400000);
  await db.brainIngestNode.updateMany({ data: { dueAt: future } });
  await db.brainIngestNode.update({
    where: { id: sm.id },
    data: { dueAt: new Date(0) },
  });
  const same = (await claimNode(db))!;
  await publishDiscovery(
    db,
    same,
    urls.map((url) => ({ url, lastmod: new Date("2026-10-01T00:00:00Z") })),
    "page",
    { etag: "v1", modified: null },
  );
  assert.equal(
    await db.brainIngestNode.count({ where: { sourceId: "kela" } }),
    6,
  );
  // Discovery must not spend browser time on old hints or shorten held-page backoff.
  await db.brainIngestNode.update({
    where: { id: sm.id }, data: { dueAt: new Date(0) },
  });
  const hintParent = (await claimNode(db))!;
  const hintCheckedAt = new Date("2026-10-18T00:00:00Z");
  const newerHint = new Date("2026-10-19T00:00:00Z");
  const olderHint = new Date("2026-10-17T00:00:00Z");
  for (const state of ["ready", "retry", "blocked", "leased", "queued"]) {
    for (const priorHint of [null, new Date("2026-10-01T00:00:00Z")]) {
      const hint = state === "ready" ? olderHint : newerHint;
      await db.brainIngestNode.update({
        where: { id: page.id },
        data: { state, dueAt: future, checkedAt: hintCheckedAt, lastmod: priorHint },
      });
      await publishDiscovery(db, hintParent, [{ url: page.url, lastmod: hint }], "page", {
        etag: "hint", modified: null, keepClaim: true,
      });
      const held = await db.brainIngestNode.findUniqueOrThrow({ where: { id: page.id } });
      assert.equal(+held.dueAt, +future, `${state}: discovery preserves scheduled checks`);
      assert.equal(held.state, state);
      assert.equal(+held.checkedAt!, +hintCheckedAt);
      assert.equal(+held.lastmod!, +hint, "Retain discovery metadata without forcing a fetch");
    }
  }
  // A missing or repeated hint neither postpones nor accelerates a scheduled refresh.
  await db.brainIngestNode.update({ where: { id: page.id }, data: { state: "ready" } });
  for (const hint of [null, olderHint, newerHint]) {
    await publishDiscovery(db, hintParent, [{ url: page.url, lastmod: hint }], "page", {
      etag: "same", modified: null, keepClaim: true,
    });
    const unchanged = await db.brainIngestNode.findUniqueOrThrow({ where: { id: page.id } });
    assert.equal(+unchanged.dueAt, +future);
    assert.equal(+unchanged.lastmod!, +newerHint);
  }
  await finishNode(db, hintParent, true);
  // A genuinely newer hint still accelerates a ready page last checked before that change.
  await db.brainIngestNode.update({
    where: { id: page.id },
    data: { state: "ready", checkedAt: hintCheckedAt, lastmod: olderHint },
  });
  // Parent unchanged does not postpone existing child work; URL updates do not duplicate it.
  await db.brainIngestNode.update({
    where: { id: sm.id },
    data: { dueAt: new Date(0) },
  });
  await publishDiscovery(
    db,
    (await claimNode(db))!,
    [{ url: page.url, lastmod: new Date("2026-10-19T00:00:00Z") }],
    "page",
    { etag: "v2", modified: null },
  );
  assert.ok(
    (await db.brainIngestNode.findUniqueOrThrow({ where: { id: page.id } }))
      .dueAt < future,
  );
  // Failed refresh preserves the known good document and vectors, including successful-check date.
  const old = new Date("2026-10-18T00:00:00Z");
  await db.brainWebSource.create({
    data: {
      url: page.url,
      title: "Fixture",
      publisher: "Kela",
      language: "en",
      fingerprint: "old",
      sections: [],
      fetchedAt: old,
      checkedAt: old,
      retryAt: old,
      space: "fixture",
    },
  });
  const body =
    '<html lang="en"><main><h1>Official guidance</h1><p>' +
    "Read the complete guidance before applying and check the required documents. ".repeat(
      4,
    ) +
    "</p></main></html>";
  const deps: IngestDeps = {
    get: async (_s, url) => ({
      url,
      status: 200,
      body: url.endsWith("robots.txt") ? "" : body,
      etag: "new",
      modified: null,
    }),
    pace: async () => {},
    render: async () => {
      throw Error("UNEXPECTED_BROWSER");
    },
    save: async () => {
      throw Error("EMBEDDING_FAILED");
    },
  };
  assert.equal((await runIngestionTick(db, deps)).error, "EMBEDDING_FAILED");
  const retained = await db.brainWebSource.findUniqueOrThrow({
    where: { url: page.url },
  });
  assert.equal(retained.fingerprint, "old");
  assert.equal(+retained.checkedAt, +old);
  // Content failures keep the last good copy and avoid hourly browser retries.
  await db.brainIngestNode.update({
    where: { id: page.id },
    data: { dueAt: new Date(0) },
  });
  deps.save = async () => {
    throw Error("SOURCE_CHUNK_LIMIT");
  };
  const beforeContentFailure = Date.now();
  assert.equal((await runIngestionTick(db, deps)).error, "SOURCE_CHUNK_LIMIT");
  const deferred = await db.brainIngestNode.findUniqueOrThrow({
    where: { id: page.id },
  });
  assert.ok(+deferred.dueAt >= beforeContentFailure + 24 * 3600000);
  assert.equal(
    (await db.brainWebSource.findUniqueOrThrow({ where: { url: page.url } }))
      .fingerprint,
    "old",
  );
  // 304 may verify an existing copy, never manufacture one or make missing data fresh.
  await db.brainIngestNode.update({
    where: { id: page.id },
    data: { dueAt: new Date(0), state: "ready", checkedAt: old, etag: "old" },
  });
  deps.get = async (_s, url) => ({
    url,
    status: url.endsWith("robots.txt") ? 200 : 304,
    body: "",
    etag: "old",
    modified: null,
  });
  assert.equal(
    (await runIngestionTick(db, deps)).error,
    "INGEST_304_WITHOUT_COPY",
  );
  // A structurally unknown last-good copy cannot be upgraded by an HTTP 304.
  const legacySections = [{ heading: "Guide", text: "Checked guidance" }];
  await db.brainWebSource.update({where:{url:page.url},data:{sections:legacySections,fingerprint:sourceFingerprint(legacySections)}});
  await db.brainIngestNode.update({where:{id:page.id},data:{dueAt:new Date(0),state:"ready"}});
  deps.get = async (_s,url,_kind,headers) => {
    if(!url.endsWith("robots.txt")) assert.equal(headers["If-None-Match"],undefined);
    return {url,status:url.endsWith("robots.txt")?200:304,body:"",etag:"old",modified:null};
  };
  assert.equal((await runIngestionTick(db,deps)).error,"INGEST_304_WITHOUT_COPY");
  assert.equal((await db.brainWebSource.findUniqueOrThrow({where:{url:page.url}})).fingerprint,sourceFingerprint(legacySections));
  deps.get = async (_s,url) => ({url,status:url.endsWith("robots.txt")?200:304,body:"",etag:"old",modified:null});
  const currentSections = [{ heading: "Guide", text: "Checked guidance", kind:"content" as const }];
  await db.brainWebSource.update({
    where: { url: page.url },
    data: {
      sections: currentSections,
      fingerprint: sourceFingerprint(currentSections),
    },
  });
  await db.brainIngestNode.update({
    where: { id: page.id },
    data: { dueAt: new Date(0), state: "ready" },
  });
  const unchanged = await runIngestionTick(db, deps);
  assert.ok("unchanged" in unchanged && unchanged.unchanged);
  await db.brainIngestNode.update({
    where: {
      id: nodeId(
        "kela",
        urls.find((u) => u !== page.url)!,
      ),
    },
    data: { dueAt: new Date(0), checkedAt: null },
  });
  assert.equal(
    (await runIngestionTick(db, deps)).error,
    "INGEST_304_WITHOUT_COPY",
  );
  // Page-count opt-out changes neither source eligibility nor the browser budget.
  const priorPageLimit = process.env.BRAIN_SOURCE_PAGE_LIMIT;
  try {
    await db.brainIngestNode.updateMany({ data: { dueAt: future } });
    const freshId = nodeId("kela", urls.find(u => u !== page.url)!);
    await db.brainIngestNode.update({ where: { id: freshId }, data: { state: "queued", claim: null, leaseUntil: null, dueAt: new Date(0) } });
    process.env.BRAIN_SOURCE_PAGE_LIMIT = "1";
    assert.equal(await claimNode(db), null, "finite cap still blocks a new page");
    process.env.BRAIN_SOURCE_PAGE_LIMIT = "unlimited";
    const unlimitedClaim = await claimNode(db);
    assert.equal(unlimitedClaim?.id, freshId, "explicit local opt-out permits the same new page");
    await finishNode(db, unlimitedClaim!, true);
  } finally {
    if (priorPageLimit === undefined) delete process.env.BRAIN_SOURCE_PAGE_LIMIT;
    else process.env.BRAIN_SOURCE_PAGE_LIMIT = priorPageLimit;
  }
  // Shared durable quota admits only one of simultaneous calls near the eight-hour ceiling.
  const account = "a".repeat(32),
    id = account + ":test",
    now = new Date();
  await db.brainBrowserBudget.create({
    data: {
      id,
      startsAt: new Date(+now - 1000),
      endsAt: new Date(+now + 86400000),
      limitMs: MAX_BROWSER_MS,
      baselineMs: MAX_BROWSER_MS - BROWSER_RESERVATION_MS,
    },
  });
  const reservations = await Promise.allSettled([
    reserveBrowser(db, account, "ingestion"),
    reserveBrowser(db, account, "interactive"),
  ]);
  assert.equal(reservations.filter((r) => r.status === "fulfilled").length, 1);
  const accepted = reservations.find(
    (r) => r.status === "fulfilled",
  ) as PromiseFulfilledResult<{ id: string; budgetId: string }>;
  await settleBrowser(db, accepted.value.id, null);
  await assert.rejects(
    reserveBrowser(db, account, "ingestion"),
    /BROWSER_MONTHLY_LIMIT/,
  );
  await settleBrowser(db, accepted.value.id, 1000);
  await settleBrowser(db, accepted.value.id, 0);
  assert.equal(
    (
      await db.brainBrowserReservation.findUniqueOrThrow({
        where: { id: accepted.value.id },
      })
    ).chargedMs,
    1000,
  );
  await assert.rejects(
    reserveBrowser(db, account, "ingestion", new Date(+now + 2 * 86400000)),
    /UNVERIFIED/,
  );
  // A protocol-sized sitemap must not exceed the database bind limit.
  await db.brainIngestSource.updateMany({ data: { enabled: false } });
  await db.brainIngestSource.update({ where: { id: "suomi" }, data: { enabled: true } });
  await db.brainIngestNode.update({ where: { id: nodeId("suomi", "https://www.suomi.fi/robots.txt") }, data: { dueAt: new Date(0) } });
  const largeRoot = (await claimNode(db))!;
  assert.equal(largeRoot.sourceId, "suomi");
  const largeEntries = Array.from({ length: 50_000 }, (_, i) => ({
    url: `https://www.suomi.fi/citizen/ingestion-fixture-${i}`,
    lastmod: null,
  }));
  await publishDiscovery(db, largeRoot, largeEntries, "page", { etag: null, modified: null });
  assert.equal(await db.brainIngestNode.count({ where: { sourceId: "suomi" } }), 50_001);
  await db.brainIngestNode.update({ where: { id: largeRoot.id }, data: { dueAt: new Date(0) } });
  const repeatRoot = (await claimNode(db))!;
  assert.equal(repeatRoot.id, largeRoot.id);
  await publishDiscovery(db, repeatRoot, largeEntries, "page", { etag: null, modified: null });
  assert.equal(await db.brainIngestNode.count({ where: { sourceId: "suomi" } }), 50_001);
  await db.brainIngestNode.update({ where: { id: largeRoot.id }, data: { dueAt: new Date(0) } });
  const overflowRoot = (await claimNode(db))!;
  await assert.rejects(publishDiscovery(db, overflowRoot, largeEntries.map(e => ({ ...e, url: e.url + "-extra" })), "page", { etag: null, modified: null }), /INGEST_FRONTIER_FULL/);
  assert.equal(await db.brainIngestNode.count({ where: { sourceId: "suomi" } }), 50_001, "overflow rolls back atomically");
  await finishNode(db, overflowRoot, true);
  // Directory pages are inventoried explicitly without filling the scrape queue.
  await db.brainIngestNode.update({where:{id:largeRoot.id},data:{dueAt:new Date(0)}});
  const directoryRoot=(await claimNode(db))!;
  const directoryUrl="https://www.suomi.fi/services/servicepoint/example/12345678-1234-1234-1234-123456789abc";
  const selection=await publishDiscovery(db,directoryRoot,[{url:directoryUrl,lastmod:new Date("2026-01-01")}],"page",{etag:null,modified:null});
  assert.equal(selection.deferred,1);
  assert.equal(await db.brainIngestNode.count({where:{url:directoryUrl}}),0);
  assert.equal((await db.brainIngestDecision.findUniqueOrThrow({where:{id:nodeId("suomi",directoryUrl)}})).reason,"structured-service-coverage-review");
  await db.brainIngestNode.updateMany({data:{dueAt:future}});
  const deferredId=nodeId("suomi",directoryUrl);
  await db.brainIngestNode.create({data:{id:deferredId,sourceId:"suomi",url:directoryUrl,kind:"page",state:"deferred",dueAt:new Date(0)}});
  assert.equal(await claimNode(db),null,"review-only inventory cannot be scraped automatically");
  const aliasUrl="https://www.suomi.fi/citizen/duplicate-test";
  await db.brainIngestNode.create({data:{id:nodeId("suomi",aliasUrl),sourceId:"suomi",url:aliasUrl,kind:"page",dueAt:new Date(0)}});
  const alias=(await claimNode(db))!;
  const html='<html lang="en"><main><h1>Public guidance</h1><p>'+"Complete published conditions. ".repeat(20)+'</p></main></html>';
  const aliasPage={url:aliasUrl,html,retrievedAt:new Date().toISOString()};
  const prepared=prepareSavedPage(aliasPage), canonical="https://www.kela.fi/identical-evidence";
  await db.brainWebSource.create({data:{url:canonical,title:"Public guidance",publisher:"Kela",language:"en",fingerprint:prepared.fingerprint,sections:prepared.sections,fetchedAt:now,checkedAt:now,retryAt:now,space:embeddingRequest(process.env,["source"],"document").space}});
  await db.$executeRaw`INSERT INTO "BrainWebChunk" (id,url,text,embedding) VALUES ('duplicate-fixture',${canonical},'Complete published conditions',${JSON.stringify(Array(768).fill(0.1))}::vector)`;
  assert.equal((await recordPageDecision(db,alias,aliasPage,null)).skip,true);
  assert.equal((await db.brainIngestDecision.findUniqueOrThrow({where:{id:alias.id}})).equivalentUrl,canonical);
  const additional={...aliasPage,html:html.replace('</p>','An additional condition applies.</p>')};
  assert.equal((await recordPageDecision(db,alias,additional,null)).skip,false,"additional information must not be discarded");
  const newer={...aliasPage,html:html.replace('<main>','<head><meta property="article:modified_time" content="2026-06-01"></head><main>')};
  await db.brainIngestDecision.create({data:{id:nodeId("kela",canonical),sourceId:"kela",url:canonical,category:"guidance",outcome:"collect",reason:"fixture",reportedUpdatedAt:new Date("2026-01-01"),reviewAt:future}});
  assert.equal((await recordPageDecision(db,alias,newer,null)).skip,false,"newer publisher-reported evidence is retained");
  await db.brainWebSource.update({where:{url:canonical},data:{checkedAt:new Date(0)}});
  assert.equal((await recordPageDecision(db,alias,aliasPage,null)).skip,false,"stale equivalent source cannot suppress ingestion");
  await finishNode(db,alias,true);
  // No source remains enabled after the isolated fixture suite.
  // Municipal discovery keeps its claim and records exclusions without queuing them.
  await db.brainIngestSource.updateMany({data:{enabled:false}});
  await db.brainIngestSource.update({where:{id:"espoo"},data:{enabled:true}});
  const municipalUrl="https://www.espoo.fi/en/childcare-and-education";
  await db.brainIngestNode.update({where:{id:nodeId("espoo",municipalUrl)},data:{dueAt:new Date(0)}});
  const municipalNode=(await claimNode(db))!;
  assert.equal(municipalNode.url,municipalUrl);
  const child="https://www.espoo.fi/en/childcare-and-education/early-childhood-education";
  const news="https://www.espoo.fi/en/news/announcement";
  const children=[{url:child,lastmod:null},{url:child,lastmod:null},{url:news,lastmod:null}];
  const found=await publishDiscovery(db,municipalNode,children,"page",{etag:null,modified:null,keepClaim:true});
  assert.equal(found.discovered,1);assert.equal(found.deferred,1);
  await publishDiscovery(db,municipalNode,children,"page",{etag:null,modified:null,keepClaim:true});
  assert.equal(await db.brainIngestNode.count({where:{url:child}}),1);
  assert.equal(await db.brainIngestNode.count({where:{url:news}}),0);
  assert.equal((await db.brainIngestDecision.findUniqueOrThrow({where:{id:nodeId("espoo",news)}})).outcome,"review");
  await db.$transaction(tx=>assertClaim(tx,municipalNode.id,municipalNode.claim!));
  await finishNode(db,municipalNode,true);
  await assert.rejects(db.$transaction(tx=>assertClaim(tx,municipalNode.id,municipalNode.claim!)),/INGEST_LEASE/);
  await db.brainIngestSource.updateMany({ data: { enabled: false } });
  console.log(
    "PASS ingestion: duplicate discovery, leases/recovery, changed hints, last-good refresh, conditional copies, shared monthly cap and unknown usage",
  );
}

