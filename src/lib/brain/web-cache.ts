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
function localOnly() {
  if (
    process.env.APP_ENV !== "local" ||
    (process.env.BRAIN_EMBEDDING_PROVIDER ?? "ollama") !== "ollama"
  )
    throw Error("SAVED_SOURCES_LOCAL_ONLY");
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
export async function saveWebPage(page: WebPage, signal: AbortSignal) {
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
    await withDatabase(
      (db) =>
        db.$executeRaw`UPDATE "BrainWebSource" SET "title"=${title},"checkedAt"=${stamp},"retryAt"=${stamp} WHERE "url"=${page.url} AND "fingerprint"=${prepared.fingerprint} AND "checkedAt"<=${stamp}`,
    );
    return "unchanged";
  }
  const vectors: number[][] = [];
  for (let i = 0; i < prepared.chunks.length; i += 4) {
    const result = await embedTexts(
      prepared.chunks.slice(i, i + 4),
      "document",
      signal,
      true,
    );
    if (result.space !== space) throw Error("REINDEX_REQUIRED");
    vectors.push(...result.vectors);
  }
  signal.throwIfAborted();
  await withDatabase((db) =>
    db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(747291)`;
      const current = (
        await tx.$queryRaw<
          { checkedAt: Date }[]
        >`SELECT "checkedAt" FROM "BrainWebSource" WHERE "url"=${page.url} LIMIT 1`
      )[0];
      if (current && current.checkedAt > stamp) return;
      if (!current) {
        const [count] = await tx.$queryRaw<
          { n: bigint }[]
        >`SELECT count(*) AS n FROM "BrainWebSource"`;
        if (Number(count.n) >= 500) throw Error("SOURCE_CACHE_FULL");
      }
      await tx.$executeRaw`INSERT INTO "BrainWebSource" ("url","title","publisher","language","fingerprint","sections","fetchedAt","checkedAt","retryAt","space") VALUES (${page.url},${title},${sourcePolicy(page.url).publisher},${prepared.language},${prepared.fingerprint},${JSON.stringify(prepared.sections)}::jsonb,${stamp},${stamp},${stamp},${space}) ON CONFLICT ("url") DO UPDATE SET "title"=EXCLUDED."title","publisher"=EXCLUDED."publisher","language"=EXCLUDED."language","fingerprint"=EXCLUDED."fingerprint","sections"=EXCLUDED."sections","fetchedAt"=EXCLUDED."fetchedAt","checkedAt"=EXCLUDED."checkedAt","retryAt"=EXCLUDED."retryAt","space"=EXCLUDED."space"`;
      await tx.$executeRaw`DELETE FROM "BrainWebChunk" WHERE "url"=${page.url}`;
      for (let i = 0; i < prepared.chunks.length; i++) {
        const id = createHash("sha256")
          .update(page.url + "|" + i + "|" + prepared.fingerprint)
          .digest("hex");
        await tx.$executeRaw`INSERT INTO "BrainWebChunk" ("id","url","text","embedding") VALUES (${id},${page.url},${prepared.chunks[i]},${JSON.stringify(vectors[i])}::vector)`;
      }
    }),
  );
  return "updated";
}
export async function savedSourceHits(plan: WebPlan, signal: AbortSignal) {
  localOnly();
  publicQuery(plan.query);
  const queries = [
    ...new Set(
      [plan.originalQuery || plan.query, plan.finnishQuery]
        .filter((q): q is string => !!q)
        .map((q) => publicQuery(q)),
    ),
  ].slice(0, 2);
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
      chunks: Map<string, number>;
    }
  >();
  for (const vector of result.vectors) {
    const candidates = await withDatabase(
      (db) => db.$queryRaw<
        {
          url: string;
          title: string;
          fingerprint: string;
          text: string;
          score: number;
        }[]
      >`
 SELECT s."url",s."title",s."fingerprint",c."text",1-(c."embedding" <=> ${JSON.stringify(vector)}::vector) AS score
 FROM "BrainWebChunk" c JOIN "BrainWebSource" s ON s."url"=c."url"
 WHERE s."space"=${result.space} AND s."checkedAt"> NOW()-interval '7 days'
 ORDER BY c."embedding" <=> ${JSON.stringify(vector)}::vector LIMIT 12`,
    );
    for (const hit of candidates) {
      if (hit.score < 0.45 || !cachePermitted(hit.url)) continue;
      const existing = merged.get(hit.url);
      const entry = (existing?.fingerprint === hit.fingerprint
        ? existing
        : undefined) ?? {
        ...hit,
        chunks: new Map<string, number>(),
      };
      entry.score = Math.max(entry.score, hit.score);
      entry.chunks.set(
        hit.text,
        Math.max(entry.chunks.get(hit.text) ?? -1, hit.score),
      );
      merged.set(hit.url, entry);
    }
  }
  return [...merged.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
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
}
export function savedWebDependencies(deps: WebDependencies): WebDependencies {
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
        old = await getSavedPage(url);
      } catch {
        signal.throwIfAborted();
      }
      const saved = () => ({
        url,
        html: savedHtml(old!.sections),
        savedPassages:
          selected.get(url)?.fingerprint === old!.fingerprint
            ? selected.get(url)!.passages
            : undefined,
        retrievedAt: old!.fetchedAt.toISOString(),
        savedState: savedFresh(old!.checkedAt, true)
          ? ("fresh" as const)
          : ("stale" as const),
      });
      if (old && savedFresh(old.checkedAt, true)) return saved();
      if (
        old &&
        old.retryAt.getTime() > Date.now() &&
        savedUsable(old.checkedAt)
      )
        return saved();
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
