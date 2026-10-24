import { publicSourceContext } from "./web-plan";
import type { ChatMessage } from "./chat-contract";
import "server-only";
import {
  savedSourceHits,
  getSavedPage,
  newestSavedSourceCheck,
} from "./web-cache";
import { savedFresh, savedUsable, sourceFingerprint } from "./web-cache-policy";
import { publicQuery, sourcePolicy } from "./web-policy";
import type { Criterion } from "./criteria-plan";
import type { WebEvidence } from "./web-search";
// No browser, external search, write or stale refresh dependency.
export async function readCriteriaCorpus(
  c: Criterion,
  signal: AbortSignal,
  deps = {
    newest: newestSavedSourceCheck,
    hits: savedSourceHits,
    page: getSavedPage,
  },
  messages?: ChatMessage[],
): Promise<WebEvidence[]> {
  const query = publicQuery(c.query),
    finnishQuery = publicQuery(c.finnishQuery);
  signal.throwIfAborted();
  const newest = await deps.newest();
  signal.throwIfAborted();
  if (!newest) return [];
  const hits = await deps.hits(
    {
      route: "web",
      query,
      finnishQuery,
      ...publicSourceContext(messages, c.need),
      terms: [],
      action: true,
      statisticsQuestion: "",
      authority: "any",
      overview: false,
      background: false,
    },
    signal,
  );
  const result: WebEvidence[] = [];
  for (const hit of hits.slice(0, 2)) {
    signal.throwIfAborted();
    if (sourcePolicy(hit.url).mode !== "adapt") continue;
    const old = await deps.page(hit.url);
    if (
      !old ||
      old.fingerprint !== hit.fingerprint ||
      sourceFingerprint(old.sections) !== old.fingerprint ||
      !savedUsable(old.checkedAt) ||
      !hit.passages.length
    )
      continue;
    result.push({
      scopeVerified: true,
      url: hit.url,
      title: hit.title,
      quote: hit.passages[0],
      passages: hit.passages,
      retrievedAt: old.fetchedAt.toISOString(),
      sourceUpdatedAt: null,
      savedState: savedFresh(old.checkedAt, true) ? "fresh" : "snapshot",
    });
  }
  return result;
}
