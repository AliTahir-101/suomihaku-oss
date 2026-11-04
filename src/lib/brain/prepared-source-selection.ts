import { selectSourceIds } from "./decision-selection";
import type { GenerationCandidate } from "./generation-reader";
import { selectJevPassages } from "./passage-selection";
import type { PreparedProviders } from "./prepared-session";
import type { PreparedSourceContext } from "./prepared-source-context";
import { rankPreview, sourceSelectionPreview } from "./source-ranking";
import { checkedPassageBundle, passageScopeCandidates, passageScopePrompt, passageScopeSchema } from "./source-passage-scope";
import { checkedPreparedPassageBundle, preparedPassageScopePrompt, preparedPassageScopeSchema } from "./prepared-passage-scope";
import type { WebEvidence } from "./web-search";

/** Pure selection boundary: no database, URL fetches, new calls or unchecked text.
 * Retrieval rewrites remain aids; the server-retained original controls scope.
 */
export async function selectPreparedEvidence(
  candidates: GenerationCandidate[], context: PreparedSourceContext, queries: string[],
  signal: AbortSignal, providers: PreparedProviders,
): Promise<WebEvidence[]> {
  if (!candidates.length) return [];
  const evidence: WebEvidence[] = [];
  const originalQuestion = context.scope.originalQuery ?? context.retrieval.originalQuery;
  const scopeQuestions = context.scope.scopeQuestions;
  const passageContext = { question: originalQuestion, previousAndCurrentQuestions: scopeQuestions, queryVariants: queries };
  const selected = providers.classifyPassages
    ? await selectJevPassages(candidates, passageContext, signal, providers.generate, providers.classifyPassages, providers.trace)
    : (await selectSourceIds({ ...passageContext, candidates: candidates.map((item, id) => ({
      id, url: item.url, language: item.language, title: rankPreview(item.title, 160),
      pageContext: rankPreview(item.pageContext, 300), preview: sourceSelectionPreview(item.passages),
    })) }, candidates.length, 2, signal, providers.generate, providers.decide)).map(id => candidates[id]);
  for (const candidate of selected) {
    signal.throwIfAborted();
    // A privacy-filtered rewrite cannot serve as an original actor anchor.
    const anchored = context.scopeStatus === "original";
    const result = await providers.generate(
      anchored ? preparedPassageScopePrompt : passageScopePrompt,
      [{ role: "user", content: JSON.stringify({
        originalQuestion, previousAndCurrentQuestions: scopeQuestions, queryVariants: queries,
        pageContext: rankPreview(candidate.pageContext, 1000), candidates: passageScopeCandidates(candidate),
      }) }],
      anchored ? preparedPassageScopeSchema(candidate.passages.length, scopeQuestions) : passageScopeSchema(candidate.passages.length),
      signal, true,
    );
    providers.trace?.({ stage: "source-scope", url: candidate.url, passageCount: candidate.passages.length, result });
    const accepted = anchored
      ? checkedPreparedPassageBundle(result, candidate, scopeQuestions)
      : checkedPassageBundle(result, candidate);
    if (accepted) evidence.push({
      scopeVerified: true, url: accepted.url, title: accepted.title, quote: accepted.passages[0],
      passages: accepted.passages, retrievedAt: accepted.retrievedAt, sourceUpdatedAt: null, savedState: "snapshot",
    });
  }
  return evidence;
}
