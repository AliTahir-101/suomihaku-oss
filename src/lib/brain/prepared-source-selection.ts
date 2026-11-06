import { selectSourceIds } from "./decision-selection";
import { recordEvidence, recordScope, sourceManifest } from "./answer-evidence-diagnostics";
import type { GenerationCandidate } from "./generation-reader";
import { selectJevPassages } from "./passage-selection";
import type { PreparedProviders } from "./prepared-session";
import type { PreparedSourceContext } from "./prepared-source-context";
import { rankPreview, sourceSelectionPreview, sourceSelectPrompt } from "./source-ranking";
import { checkedPassageBundle, passageScopeCandidates, passageScopePrompt, passageScopeSchema } from "./source-passage-scope";
import { checkedPreparedPassageBundle, preparedPassageScopeCandidates, preparedPassageScopePrompt, preparedPassageScopeSchema, preparedBoundPassageDecision, preparedBoundPassageScopeSchema, preparedBoundPassageScopePrompt } from "./prepared-passage-scope";
import type { WebEvidence } from "./web-search";
import { checkedPreparedCriterionTask, preparedCriterionScopeInstruction, preparedCriterionScopeResult, preparedCriterionScopeSchema, type PreparedCriterionTask } from "./prepared-criterion-task";
import { checkedPreparedActorSelection, preparedActorSelectionInstruction, preparedActorSelectionSchema, type PreparedActorContext } from "./prepared-actor-context";
import { preparedGuidanceDecision, preparedGuidanceScopePrompt, preparedGuidanceScopeSchema } from "./prepared-guidance-scope";

/** Pure selection boundary: no database, URL fetches, new calls or unchecked text.
 * Retrieval rewrites remain aids; the server-retained original controls scope.
 */
export async function selectPreparedEvidence(
  candidates: GenerationCandidate[], context: PreparedSourceContext, queries: string[],
  signal: AbortSignal, providers: PreparedProviders,
): Promise<WebEvidence[]> {
  return selectEvidence(candidates,context,queries,signal,providers);
}

/** Prepared per-criterion reader: original scope is still the authority, while
 * this explicit subtask determines which criterion may receive the evidence. */
export async function selectPreparedCriterionEvidence(
  candidates: GenerationCandidate[], context: PreparedSourceContext, queries: string[],
  signal: AbortSignal, providers: PreparedProviders, rawTask: PreparedCriterionTask,
): Promise<WebEvidence[]> {
  return selectEvidence(candidates,context,queries,signal,providers,checkedPreparedCriterionTask(rawTask));
}
async function selectEvidence(
  candidates: GenerationCandidate[], context: PreparedSourceContext, queries: string[],
  signal: AbortSignal, providers: PreparedProviders, task?: PreparedCriterionTask,
): Promise<WebEvidence[]> {
  if (!candidates.length) return [];
  const evidence: WebEvidence[] = [];
  const originalQuestion = context.scope.originalQuery ?? context.retrieval.originalQuery;
  const scopeQuestions = context.scope.scopeQuestions;
  const passageContext = { question: originalQuestion, previousAndCurrentQuestions: scopeQuestions, queryVariants: queries, ...(task ? {retrievalTask:task} : {}) };
  const generateSelection: PreparedProviders["generate"] = task ? (system,...args)=>providers.generate(system+"\n"+preparedCriterionScopeInstruction,...args) : providers.generate;
  const decideSelection: PreparedProviders["decide"] = task && providers.decide ? (request,s)=>providers.decide!({...request,instructions:request.instructions+"\n"+preparedCriterionScopeInstruction},s) : providers.decide;
  const actorSelectionTask = context.scopeStatus === "original" && !providers.classifyPassages && !providers.decide ? task : undefined;
  let actorContext: PreparedActorContext | undefined;
  const selectionState = { ...passageContext, candidates: candidates.map((item, id) => ({ id, url: item.url, language: item.language, title: rankPreview(item.title, 160), pageContext: rankPreview(item.pageContext, 300), preview: sourceSelectionPreview(item.passages) })) };
  const proposed = actorSelectionTask ? checkedPreparedActorSelection(await generateSelection(sourceSelectPrompt+"\n"+preparedActorSelectionInstruction+"\nGive each participant the requested relational role, separately from audience. A sponsor and applicant can both be individuals. Roles must come from original USER intent, not a source. Set personalEligibility true only if the original user asks to establish whether a particular person qualifies. A request to explain a process or its general conditions is not by itself a personal qualification request. Include role and personalEligibility as the schema requires.",
    [{ role: "user", content: JSON.stringify(selectionState) }], preparedActorSelectionSchema(candidates.length, scopeQuestions), signal, true), candidates.length, actorSelectionTask, scopeQuestions) : undefined;
  if (proposed) actorContext = proposed.context;
  const selected = proposed ? proposed.ids.map(id => candidates[id]) : providers.classifyPassages
    ? await selectJevPassages(candidates, passageContext, signal, generateSelection, providers.classifyPassages, providers.trace)
    : (await selectSourceIds({ ...passageContext, candidates: candidates.map((item, id) => ({
      id, url: item.url, language: item.language, title: rankPreview(item.title, 160),
      pageContext: rankPreview(item.pageContext, 300), preview: sourceSelectionPreview(item.passages),
    })) }, candidates.length, 2, signal, generateSelection, decideSelection)).map(id => candidates[id]);
  if(providers.profile?.evidenceActive())recordEvidence(providers.profile.evidence,{stage:"selected",criterion:task?Number(task.id.slice(1)):0,...sourceManifest(selected)});
  let coveredFacets=0;
  for (const candidate of selected) {
    // The existing selection nominates at most one complement. No extra model
    // selection, query, page fetch or third scope call is introduced.
    if(actorContext?.facets && evidence.length && (coveredFacets&actorContext.facets)===actorContext.facets)break;
    try {
    signal.throwIfAborted();
    // A privacy-filtered rewrite cannot serve as an original actor anchor.
    const anchored = context.scopeStatus === "original";
    const relational=!!actorContext?.intent;
    const baseSchema = actorContext ? relational ? preparedGuidanceScopeSchema(candidate.passages.length,actorContext) : preparedBoundPassageScopeSchema(candidate.passages.length, actorContext) : anchored ? preparedPassageScopeSchema(candidate.passages.length, scopeQuestions) : passageScopeSchema(candidate.passages.length);
    const result = await providers.generate(
      (actorContext ? relational ? preparedGuidanceScopePrompt : preparedBoundPassageScopePrompt : anchored ? preparedPassageScopePrompt : passageScopePrompt)+(task ? "\n"+preparedCriterionScopeInstruction : ""),
      [{ role: "user", content: JSON.stringify({
        originalQuestion, previousAndCurrentQuestions: scopeQuestions, ...(task ? {retrievalTask:task} : {queryVariants:queries}),
        ...(actorContext ? { actorContext: { criterionId: actorContext.task.id, actors: actorContext.actors, ...(relational?{intent:actorContext.intent,facets:actorContext.facets,personalEligibility:actorContext.personalEligibility}:{}) } } : {}),
        pageContext: rankPreview(candidate.pageContext, 1000), candidates: anchored ? preparedPassageScopeCandidates(candidate) : passageScopeCandidates(candidate),
      }) }],
      task && !actorContext ? preparedCriterionScopeSchema(baseSchema,task) : baseSchema,
      signal, true,
    );
    if (!task) providers.trace?.({ stage: "source-scope", url: candidate.url, passageCount: candidate.passages.length, result });
    const scopedResult = task && !actorContext ? preparedCriterionScopeResult(result,task,anchored) : result;
    const guidanceDecision=relational&&actorContext&&task?preparedGuidanceDecision(scopedResult,candidate,actorContext,task,scopeQuestions):undefined;
    const boundDecision = !guidanceDecision&&actorContext&&task ? preparedBoundPassageDecision(scopedResult,candidate,actorContext,task,scopeQuestions) : undefined;
    if (boundDecision?.kind === "invalid-contract") throw Error("SOURCE_RANK_INVALID");
    const accepted = guidanceDecision ? guidanceDecision.candidate : boundDecision ? boundDecision.candidate : anchored
      ? checkedPreparedPassageBundle(scopedResult, candidate, scopeQuestions)
      : checkedPassageBundle(scopedResult, candidate);
    // Checked closed classifications only. Never forward the generic raw trace.
    const criterion = task ? Number(task.id.slice(1)) : 0;
    const diagnostics = providers.profile?.evidenceActive() ? providers.profile.evidence : undefined;
    recordScope(diagnostics,criterion,candidate,guidanceDecision?.diagnosticResult??scopedResult,guidanceDecision?.diagnostics??boundDecision?.diagnostics);
    if(diagnostics)recordEvidence(diagnostics,{stage:"accepted",criterion,...sourceManifest(accepted ? [accepted] : [])});
    // The observer cannot repair a wrong task ID or change a checked judgement.
    if (task) providers.trace?.({ stage: "source-scope", url: candidate.url, passageCount: candidate.passages.length, taskId: task.id, result: structuredClone(scopedResult) });
    if (accepted) evidence.push({
      scopeVerified: true, url: accepted.url, title: accepted.title, quote: accepted.passages[0],
      passages: accepted.passages, retrievedAt: accepted.retrievedAt, sourceUpdatedAt: null, savedState: "snapshot",
      ...(guidanceDecision?{guidance:guidanceDecision.support,guidanceContract:"prepared-guidance-v1" as const}:{}),
    });
    coveredFacets|=guidanceDecision?.coveredFacets??0;
    } catch(error) {
      signal.throwIfAborted();
      // A failed/empty/budget-limited complement cannot erase earlier checked
      // passages. It cannot approve new claims or trigger another attempt.
      if(!evidence.length)throw error;
      break;
    }
  }
  return evidence;
}
