import { embedSourceSections } from "./source-embedding";
import { balancedPassages } from "./source-passages";
import { sourcePageLimit } from "./source-storage-policy";
import {
  rankPreview,
  distinctSourceContent,
  sourceRankPrompt,
  sourceSelectPrompt,
  sourceChoiceSchema,
  withSourceAlternative,
  checkedSourceIds,
  scopedSourceEvidence,
  verifiedSnapshotPassages,
} from "./source-ranking";
import { structuredChat } from "./chat-provider";
import type { DecisionModel } from "./decision-provider";
import { selectSourceIds } from "./decision-selection";
import { modelProvider } from "./model-provider";
import { assertClaim } from "./ingestion/store";
import { explicitServices } from "./web-service";
import "server-only";
import { createHash } from "node:crypto";
import { withDatabase } from "../db";
import { embedTexts } from "./embedding-provider";
import { embeddingRequest } from "./embedding-contract";
import { sourcePolicy, publicQuery } from "./web-policy";
import {
  cachePermitted,
  prepareSavedPage,
  savedHtml,
  savedFresh,
  currentExtraction,
  savedUsable,
} from "./web-cache-policy";
import type { GuidanceSection } from "./web-sections";
import type { WebDependencies, WebPage } from "./web-search";
import type { WebPlan } from "./web-plan";
type Saved = {
  url: string;
  title: string;
  fingerprint: string;
  sections: GuidanceSection[];
  fetchedAt: Date;
  checkedAt: Date;
  retryAt: Date;
  space: string;
};
async function sourceRead<T>(stage: string, operation: () => Promise<T>): Promise<T> {
  try { return await operation(); }
  catch (error) {
    throw new Error(`SAVED_SOURCE_${stage}: ${error instanceof Error ? error.message : "READ_FAILED"}`, { cause: error });
  }
}
function localOnly() {
  if (
    process.env.APP_ENV !== "local" ||
    (process.env.BRAIN_EMBEDDING_PROVIDER ?? "ollama") !== "ollama"
  )
    throw Error("SAVED_SOURCES_LOCAL_ONLY");
}
// Read-only inventory preflight; an empty corpus avoids unnecessary retrieval.
export async function newestSavedSourceCheck(): Promise<Date | null> {
  localOnly();
  return withDatabase(async db => {
    const [row] = await db.$queryRaw<{newest: Date | null}[]>`SELECT max("checkedAt") AS newest FROM "BrainWebSource"`;
    return row?.newest ?? null;
  });
}
export async function getSavedPage(url: string): Promise<Saved | undefined> {
  localOnly();
  if (!cachePermitted(url)) return;
  return withDatabase(
    async (db) =>
      (
        await db.$queryRaw<
          Saved[]
        >`SELECT "url","title","fingerprint","sections","fetchedAt","checkedAt","retryAt","space" FROM "BrainWebSource" WHERE "url"=${url} LIMIT 1`
      )[0],
  );
}
export async function saveWebPage(
  page: WebPage,
  signal: AbortSignal,
  guard?: { id: string; claim: string },
) {
  localOnly();
  const prepared = prepareSavedPage(page);
  const old = await getSavedPage(page.url);
  const space = embeddingRequest(process.env, ["source"], "document").space;
  const stamp = new Date(page.retrievedAt);
  if (!Number.isFinite(stamp.getTime())) throw Error("SOURCE_DATE");
  const title = (
    page.html.match(/<title[^>]*>([^<]{1,200})<\/title>/i)?.[1] ||
    prepared.sections[0].heading ||
    new URL(page.url).hostname
  ).trim();
  if (old?.fingerprint === prepared.fingerprint && old.space === space) {
    await withDatabase((db) =>
      db.$transaction(async (tx) => {
        if (guard) await assertClaim(tx, guard.id, guard.claim);
        await tx.$executeRaw`UPDATE "BrainWebSource" SET "title"=${title},"language"=${prepared.language},"checkedAt"=${stamp},"retryAt"=${stamp} WHERE "url"=${page.url} AND "fingerprint"=${prepared.fingerprint} AND "checkedAt"<=${stamp}`;
      }),
    );
    return "unchanged";
  }
  const {chunks, vectors} = await embedSourceSections(
    prepared.sections, space,
    (texts, childSignal) => embedTexts(texts, "document", childSignal, true), signal,
  );
  signal.throwIfAborted();
  await withDatabase((db) =>
    db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(747291)`;
      if (guard) await assertClaim(tx, guard.id, guard.claim);
      const current = (
        await tx.$queryRaw<
          { checkedAt: Date }[]
        >`SELECT "checkedAt" FROM "BrainWebSource" WHERE "url"=${page.url} LIMIT 1`
      )[0];
      if (current && current.checkedAt > stamp) return;
      const pageLimit = sourcePageLimit();
      if (!current && pageLimit !== null) {
        const [count] = await tx.$queryRaw<
          { n: bigint }[]
        >`SELECT count(*) AS n FROM "BrainWebSource"`;
        if (Number(count.n) >= pageLimit)
          throw Error("SOURCE_CACHE_FULL");
      }
      await tx.$executeRaw`INSERT INTO "BrainWebSource" ("url","title","publisher","language","fingerprint","sections","fetchedAt","checkedAt","retryAt","space") VALUES (${page.url},${title},${sourcePolicy(page.url).publisher},${prepared.language},${prepared.fingerprint},${JSON.stringify(prepared.sections)}::jsonb,${stamp},${stamp},${stamp},${space}) ON CONFLICT ("url") DO UPDATE SET "title"=EXCLUDED."title","publisher"=EXCLUDED."publisher","language"=EXCLUDED."language","fingerprint"=EXCLUDED."fingerprint","sections"=EXCLUDED."sections","fetchedAt"=EXCLUDED."fetchedAt","checkedAt"=EXCLUDED."checkedAt","retryAt"=EXCLUDED."retryAt","space"=EXCLUDED."space"`;
      await tx.$executeRaw`DELETE FROM "BrainWebChunk" WHERE "url"=${page.url}`;
      for (let i = 0; i < chunks.length; i++) {
        const id = createHash("sha256")
          .update(page.url + "|" + i + "|" + prepared.fingerprint)
          .digest("hex");
        await tx.$executeRaw`INSERT INTO "BrainWebChunk" ("id","url","text","embedding") VALUES (${id},${page.url},${chunks[i]},${JSON.stringify(vectors[i])}::vector)`;
      }
    }),
  );
  return "updated";
}
export async function savedSourceCandidates(
  plan: WebPlan,
  signal: AbortSignal,
) {
  localOnly();
  publicQuery(plan.query);
  const queries = [
    ...new Set(
      [plan.originalQuery, plan.query, plan.finnishQuery]
        .filter((q): q is string => !!q)
        .map((q) => publicQuery(q)),
    ),
  ].slice(0, 3);
  const result = await embedTexts(
    queries.map(
      (q) =>
        q +
        " " +
        (plan.service ? [{ name: plan.service }] : explicitServices(q))
          .map((s) => s.name)
          .join(" "),
    ),
    "query",
    signal,
    true,
  );
  const merged = new Map<
    string,
    {
      url: string;
      title: string;
      fingerprint: string;
      score: number;
      rankScore: number;
      chunks: Map<string, number>;
    }
  >();
  // Bound nearest-neighbour work before per-page windowing; source checks still follow.
  for (const vector of result.vectors) {
    const candidates = await withDatabase(
      (db) => db.$transaction(async (tx) => {
        // HNSW's default search breadth (40) would silently underfill our existing
        // 288-chunk shortlist. Keep this setting local to this read transaction;
        // it changes candidate search breadth, not source validation or deadlines.
        await tx.$queryRaw`SELECT set_config('hnsw.ef_search', '288', true)`;
        return tx.$queryRaw<
        {
          url: string;
          title: string;
          fingerprint: string;
          text: string;
          score: number;
        }[]
      >`
 WITH nearest AS MATERIALIZED (
 SELECT s."url",s."title",s."fingerprint",c."text",c."embedding" <=> ${JSON.stringify(vector)}::vector AS distance
 FROM "BrainWebChunk" c JOIN "BrainWebSource" s ON s."url"=c."url"
 WHERE s."space"=${result.space}
 ORDER BY c."embedding" <=> ${JSON.stringify(vector)}::vector LIMIT 288
 ), ranked AS (
 SELECT "url","title","fingerprint","text",1-distance AS score,
 row_number() OVER (PARTITION BY "url" ORDER BY distance) AS ordinal FROM nearest)
 SELECT "url","title","fingerprint","text",score FROM ranked WHERE ordinal<=3 ORDER BY score DESC LIMIT 96`;
      }),
    );
    const seen = new Set<string>();
    for (const hit of candidates) {
      if (hit.score < 0.45 || !cachePermitted(hit.url)) continue;
      const existing = merged.get(hit.url);
      const entry = (existing?.fingerprint === hit.fingerprint
        ? existing
        : undefined) ?? {
        ...hit,
        rankScore: 0,
        chunks: new Map<string, number>(),
      };
      if (!seen.has(hit.url)) {
        seen.add(hit.url);
        entry.rankScore += 1 / (20 + seen.size);
      }
      entry.score = Math.max(entry.score, hit.score);
      entry.chunks.set(
        hit.text,
        Math.max(entry.chunks.get(hit.text) ?? -1, hit.score),
      );
      merged.set(hit.url, entry);
    }
  }
  // One bounded lexical signal supplements multilingual vector ranks. Only
  // already retrieved, policy-checked candidates can be promoted; titles cannot
  // themselves establish evidence or bypass source verification.
  if (merged.size) {
    const titleQueries = queries.map(q => [q, ...plan.terms.map(publicQuery)].join(" "));
    const titles = await withDatabase(db => db.$queryRaw<{url:string; fingerprint:string; score:number}[]>`
      WITH candidates AS (
        SELECT s.url, s.fingerprint, s.title,
          CASE left(lower(s.language),2)
            WHEN 'fi' THEN 'finnish'::regconfig WHEN 'sv' THEN 'swedish'::regconfig
            WHEN 'ru' THEN 'russian'::regconfig WHEN 'en' THEN 'english'::regconfig
            ELSE 'simple'::regconfig END AS config
        FROM "BrainWebSource" s
        WHERE s.url=ANY(${[...merged.keys()]}::text[]) AND s.space=${result.space}
         
      ), ranked AS (
        SELECT c.url,c.fingerprint,max(ts_rank_cd(to_tsvector(c.config,c.title),
          to_tsquery(c.config,(SELECT string_agg(quote_literal(term),' | ')
            FROM unnest(tsvector_to_array(to_tsvector(c.config,q.text))) AS term)),32)) AS score
        FROM candidates c CROSS JOIN jsonb_array_elements_text(${JSON.stringify(titleQueries)}::jsonb) AS q(text)
        GROUP BY c.url,c.fingerprint
      ) SELECT url,fingerprint,score FROM ranked WHERE score>0 ORDER BY score DESC,url LIMIT 16`);
    for (const [rank,title] of titles.entries()) {
      const entry=merged.get(title.url);
      if (entry?.fingerprint===title.fingerprint) entry.rankScore+=1/(20+rank+1);
    }
  }
  const shortlist = distinctSourceContent(
    [...merged.values()].sort(
      (a, b) => b.rankScore - a.rankScore || b.score - a.score,
    ),
  )
    .slice(0, 16)
    .map(({ url, title, fingerprint, score, chunks }) => ({
      url,
      title,
      score,
      fingerprint,
      passages: [...chunks]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([text]) => text)
        .reduce<string[]>(
          (out, text) =>
            out.join("").length + text.length <= 6500 ? [...out, text] : out,
          [],
        ),
    }));
  return {
    shortlist,
    queries,
    queryVectors: result.vectors,
    space: result.space,
  };
}
export async function savedSourceHits(
  plan: WebPlan,
  signal: AbortSignal,
  trace?: (event: {
    stage: string;
    candidates: unknown;
    result: unknown;
  }) => void,
  decide?: DecisionModel,
) {
  const { shortlist, queries, queryVectors, space } =
    await sourceRead("CANDIDATES", () => savedSourceCandidates(plan, signal));
  if (!shortlist.length) return [];
  // This pilot cannot silently start hosted-model spending.
  if (modelProvider(process.env) !== "ollama")
    throw Error("LOCAL_RANKER_REQUIRED");

  const select = async (
    items: (typeof shortlist[number] & { pageContext?: string })[],
    maxItems: number,
    verify = false,
  ) => {
    // The exact bounded text checked here is the only text eligible for narration.
    // Never approve a preview and then expose the unseen remainder of its chunk.
    const reviewed = verify ? items.map(h => ({...h, passages: h.passages.map(p => rankPreview(p, 1500))})) : items;
    const schema = sourceChoiceSchema(items.length, verify, maxItems);
    const raw = await sourceRead(verify ? "SCOPE_MODEL" : "SELECT_MODEL", () => {
      const generateSelection: typeof structuredChat = async (prompt,messages,schema,s,admin) => {
        if (verify || !decide) return structuredChat(prompt,messages,schema,s,admin);
        return {ids:await selectSourceIds(JSON.parse(messages[0].content),items.length,maxItems,s,structuredChat,decide)};
      };
      return generateSelection(
      verify ? sourceRankPrompt : sourceSelectPrompt,
      [
        {
          role: "user",
          content: JSON.stringify({
            question: plan.query,
            originalQuestion: plan.originalQuery ?? plan.query,
            previousAndCurrentQuestions: plan.scopeQuestions ?? [],
            queryVariants: queries,
            candidates: reviewed.map((h, id) => ({
              id,
              url: h.url,
              title: rankPreview(h.title, 160),
              ...(verify ? { pageContext: rankPreview(h.pageContext ?? "", 1000) } : {}),
              ...(verify
                ? {
                    passages: h.passages.map((p, id) => ({
                      id,
                      text: rankPreview(p, 1500),
                    })),
                  }
                : {
                    preview: h.passages
                      .slice(0, 3)
                      .map((p) => rankPreview(p, 200))
                      .join("\n"),
                  }),
            })),
          }),
        },
      ],
      schema,
      signal,
      true,
    );
    });
    trace?.({
      stage: verify ? "scope" : "selection",
      candidates: reviewed,
      result: raw,
    });
    const accepted = verify
      ? scopedSourceEvidence(raw, reviewed)
      : checkedSourceIds(raw, items.length).map(id => items[id]);
    if (accepted.length > maxItems) throw Error("SOURCE_RANK_INVALID");
    return accepted;
  };
  // Focused retrieval verifies the fused top candidate first; only a rejected
  // candidate requires intent-aware selection of a different source.
  // Similarity alone does not establish the requested action or audience.
  const selected = plan.overview === true ? await select(shortlist, 2) : shortlist.slice(0, 1);
  // Once a page is selected, retrieve within that page for each query variant.
  // Short follow-ups can have low absolute similarity despite ranking the right
  // section first. Do not let the translated query's higher scores hide it.
  const verifySources = async (items: typeof shortlist) => {
    const refined = [];
    for (const hit of items) {
      const groups: string[][] = [];
      for (const vector of queryVectors) {
        signal.throwIfAborted();
        const rows = await sourceRead("PAGE_CHUNKS", () => withDatabase(
          (db) => db.$queryRaw<{ text: string }[]>`
        SELECT c.text FROM "BrainWebChunk" c JOIN "BrainWebSource" s ON s.url=c.url
        WHERE s.url=${hit.url} AND s.fingerprint=${hit.fingerprint}
          AND s.space=${space}
        ORDER BY c.embedding <=> ${JSON.stringify(vector)}::vector LIMIT 3`,
        ));
        groups.push(rows.map((row) => row.text));
      }
      // Parent context explains what the selected page is about; a matching
      // cost/cancellation paragraph alone can otherwise hide the actual service.
      const overviewId = createHash("sha256")
        .update(hit.url + "|0|" + hit.fingerprint)
        .digest("hex");
      const overview = await sourceRead("PAGE_CONTEXT", () => withDatabase(
        (db) => db.$queryRaw<{ text: string }[]>`
      SELECT c.text FROM "BrainWebChunk" c JOIN "BrainWebSource" s ON s.url=c.url
      WHERE c.id=${overviewId} AND s.url=${hit.url} AND s.fingerprint=${hit.fingerprint}
        AND s.space=${space} LIMIT 1`,
      ));
      groups.push(overview.map((row) => row.text));
      const passages = balancedPassages(groups, 6);
      if (passages.length) refined.push({ ...hit, passages, pageContext: overview.map((row) => row.text).join("\n") });
    }
    // Independent calls prevent one relevant source from carrying an unrelated
    // companion through the scope check. Still at most two candidates, under the
    // same caller deadline; no retries of a model judgement.
    const verified: typeof shortlist = [];
    for (const hit of refined) verified.push(...(await select([hit], 1, true)));
    return verified;
  };
  return withSourceAlternative(selected, shortlist, verifySources,
    items => items.length ? select(items, 1) : Promise.resolve([]));
}
export function savedWebDependencies(deps: WebDependencies, storage = { page: getSavedPage }): WebDependencies {
  const selected = new Map<
    string,
    { fingerprint: string; passages: string[] }
  >();
  return {
    ...deps,
    cached: async (plan, signal) => {
      try {
        const hits = await savedSourceHits(plan, signal);
        selected.clear();
        for (const hit of hits) selected.set(hit.url, hit);
        return hits;
      } catch {
        signal.throwIfAborted();
        return [];
      }
    },
    read: async (url, signal) => {
      let old: Saved | undefined;
      try {
        old = await storage.page(url);
      } catch {
        signal.throwIfAborted();
      }
      const saved = () => ({
        url,
        html: savedHtml(old!.sections),
        savedPassages: verifiedSnapshotPassages(selected.get(url), old!.fingerprint),
        retrievedAt: old!.fetchedAt.toISOString(),
        savedState: savedFresh(old!.checkedAt, true)
          ? ("fresh" as const)
          : ("snapshot" as const),
      });
      // Refresh runs independently; a valid snapshot need not block on the network.
      if (old && !currentExtraction(old.fingerprint, old.sections)) old = undefined;
      verifiedSnapshotPassages(selected.get(url), old?.fingerprint);
      if (old && savedUsable(old.checkedAt)) return saved();
      try {
        const page = await deps.read(url, signal);
        if (cachePermitted(url)) {
          try {
            await saveWebPage(page, signal);
          } catch (error) {
            signal.throwIfAborted();
            if (
              old &&
              savedUsable(old.checkedAt) &&
              error instanceof Error &&
              error.message === "SOURCE_INCOMPLETE"
            )
              throw error;
          }
        }
        return page;
      } catch (error) {
        signal.throwIfAborted();
        if (!old || !savedUsable(old.checkedAt)) throw error;
        try {
          await withDatabase(
            (db) =>
              db.$executeRaw`UPDATE "BrainWebSource" SET "retryAt"=NOW()+interval '1 hour' WHERE "url"=${url}`,
          );
        } catch {
          /* Cache maintenance must not conceal last good evidence. */
        }
        return saved();
      }
    },
  };
}
