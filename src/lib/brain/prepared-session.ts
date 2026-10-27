
import type {SearchProfile} from "./search-profile";
import type {PassageModel} from "./passage-decision";
import {balancedPassages} from "./source-passages";
import {selectJevPassages} from "./passage-selection";
/** Review-only combined reader. No HTTP route, activation, crawling or provider credentials. */
import type {Client} from "pg";
import type {DecisionModel} from "./decision-provider";
import {selectSourceIds} from "./decision-selection";
import {preparedRead,preparedCatalogueContext} from "./prepared-catalogue";
import {planCriteriaTurn} from "./criteria-planner";
import {executeCriteria} from "./criteria-executor";
import {runBrainPlan} from "./orchestrator";
import {publicChatAnswer} from "./public-chat";
import {isPublicTopic} from "./public-chat-contract";
import {planGuidedQuestion} from "./question";
import {executeBrainTool} from "./tools";
import {formatBrainAnswer,type BrainLanguage} from "./answer";
import {citedAnswer} from "./chat-result";
import {reviewCandidates,type GenerationCandidate} from "./generation-reader";
import type {structuredChat} from "./chat-provider";
import type {CriteriaPlan,Criterion} from "./criteria-plan";
import type {ChatMessage} from "./chat-contract";
import type {WebEvidence} from "./web-search";
import {publicQuery,sourcePolicy} from "./web-policy";
import {publicSourceContext} from "./web-plan";
import {rankPreview,distinctSourceContent,sourceSelectionPreview} from "./source-ranking";
import {passageScopePrompt,passageScopeSchema,passageScopeCandidates,checkedPassageBundle} from "./source-passage-scope";
export type PreparationRef={generation:string;id:string};
export async function preparedStatistics(db:Client,ref:PreparationRef,call:unknown,language:BrainLanguage,signal:AbortSignal){
 return preparedRead(db,ref,async()=>{
  const result=await runBrainPlan(call,language,signal,async input=>{
   if(input.topic==="services")throw Error("PTV_RELEVANCE_REVIEW_REQUIRED");
   if(isPublicTopic(input.topic)){const {language,...selection}=input;return publicChatAnswer(db,selection,language);}
   const guided=planGuidedQuestion(input);return citedAnswer(formatBrainAnswer(await executeBrainTool(db,guided.name,guided.input),language));
  });
  if(result.kind!=="answer")throw Error("PREPARED_TYPED_READ_UNAVAILABLE");return result.result;
 });
}
export type PreparedProviders={
 profile?:SearchProfile;
 // Caller must reserve the shared durable budget before any hosted call.
 generate:typeof structuredChat;
 decide?:DecisionModel;
 classifyPassages?:PassageModel;

 trace?:(event:Record<string,unknown>)=>void;
 embed:(queries:string[],signal:AbortSignal)=>Promise<{space:string;vectors:number[][]}>;
};
/** Fuse rankings across corpus kinds and query languages; neither kind gets first-12 priority. */
export function rankPreparedCandidates(lists:GenerationCandidate[][]){
 if(lists.length>6||lists.some(list=>list.length>12))throw Error("PREPARED_CANDIDATE_BOUND");
 const merged=new Map<string,{candidate:GenerationCandidate;score:number;groups:string[][]}>();
 for(const list of lists){const seen=new Set<string>();for(const [rank,item] of list.entries()){
  const key=item.url+"|"+item.fingerprint+"|"+item.retrievedAt;if(seen.has(key))continue;seen.add(key);
  const old=merged.get(key);if(old){old.score+=1/(60+rank+1);old.groups.push(item.passages);}
  else merged.set(key,{candidate:{...item,passages:[...item.passages]},groups:[item.passages],score:1/(60+rank+1)});
 }}
 return distinctSourceContent([...merged.values()].sort((a,b)=>b.score-a.score||a.candidate.url.localeCompare(b.candidate.url)).map(v=>({...v.candidate,passages:balancedPassages(v.groups,6,9000)}))).slice(0,12);
}
// Keep the resolved subject in the user's language without sending private wording.
export function preparedQueries(c: Pick<Criterion,"need"|"query"|"finnishQuery">, originalQuery: string, hasRetainedContext = false) {
 let localized=originalQuery;
 try { if(hasRetainedContext) localized=publicQuery(c.need); } catch { /* Keep the privacy-filtered original fallback. */ }
 return [...new Set([localized,c.query,c.finnishQuery].filter((v):v is string=>!!v))].slice(0,3).map(publicQuery);
}
export async function preparedCorpus(db:Client,ref:PreparationRef,c:Criterion,messages:ChatMessage[],signal:AbortSignal,providers:PreparedProviders):Promise<WebEvidence[]>{
 const linked=await preparedRead(db,ref,async checked=>checked.corpus);
 if(!linked.indexReady)throw Error("PREPARED_CORPUS_INDEX_PENDING");
 const context=publicSourceContext(messages,c.need),queries=preparedQueries(c,context.originalQuery,context.scopeQuestions.length>1);
 signal.throwIfAborted();const embeddings=await providers.embed(queries,signal);if(embeddings.space!==linked.space||embeddings.vectors.length!==queries.length)throw Error("PREPARED_QUERY_SPACE");
 const lists:GenerationCandidate[][]=[];
 for(let i=0;i<queries.length;i++)for(const kind of ["webChunks","ptvChunks"] as const){
  signal.throwIfAborted();const read=()=>reviewCandidates(db,ref.generation,linked.space,queries[i],embeddings.vectors[i],kind);
  const found=await (providers.profile ? providers.profile.measure("hybrid-read",read) : read());
  providers.trace?.({stage:"hybrid-retrieval",kind,query:queries[i],rejected:found.rejected,truncated:found.truncated,candidates:found.candidates.map(c=>({url:c.url,sourceId:c.sourceId,language:c.language,fingerprint:c.fingerprint}))});
  lists.push(found.candidates.filter(candidate=>sourcePolicy(candidate.url).mode==="adapt"));
 }
 const candidates=rankPreparedCandidates(lists),evidence:WebEvidence[]=[];if(!candidates.length)return evidence;
 providers.trace?.({stage:"hybrid-fused",candidates:candidates.map(c=>({url:c.url,kind:c.kind,language:c.language,fingerprint:c.fingerprint}))});
 const passageContext={question:context.originalQuery,previousAndCurrentQuestions:context.scopeQuestions,queryVariants:queries};
 const selectedCandidates=providers.classifyPassages ? await selectJevPassages(candidates,passageContext,signal,providers.generate,providers.classifyPassages,providers.trace) :
  (await selectSourceIds({...passageContext,candidates:candidates.map((item,id)=>({id,url:item.url,language:item.language,title:rankPreview(item.title,160),pageContext:rankPreview(item.pageContext,300),preview:sourceSelectionPreview(item.passages)}))},candidates.length,2,signal,providers.generate,providers.decide)).map(id=>candidates[id]);
 for(const selected of selectedCandidates){
  const candidate=selected;
  const result=await providers.generate(passageScopePrompt,[{role:"user",content:JSON.stringify({question:c.query,originalQuestion:context.originalQuery,previousAndCurrentQuestions:context.scopeQuestions,queryVariants:queries,pageContext:rankPreview(candidate.pageContext,1000),candidates:passageScopeCandidates(candidate)})}],passageScopeSchema(candidate.passages.length),signal,true);
  providers.trace?.({stage:"source-scope",url:candidate.url,passageCount:candidate.passages.length,result});
  const accepted=checkedPassageBundle(result,candidate);
  if(accepted)evidence.push({scopeVerified:true,url:accepted.url,title:accepted.title,quote:accepted.passages[0],passages:accepted.passages,retrievedAt:accepted.retrievedAt,sourceUpdatedAt:null,savedState:"snapshot"});
 }
 return evidence;
}
export async function executePrepared(db:Client,ref:PreparationRef,plan:CriteriaPlan,messages:ChatMessage[],language:BrainLanguage,signal:AbortSignal,providers:PreparedProviders){
 return executeCriteria(plan,language,signal,{read:call=>providers.profile ? providers.profile.measure("statistics",()=>preparedStatistics(db,ref,call,language,signal)) : preparedStatistics(db,ref,call,language,signal),corpus:(c,s)=>preparedCorpus(db,ref,c,messages,s,providers)});
}
export async function planPreparedTurn(db:Client,ref:PreparationRef,messages:ChatMessage[],language:BrainLanguage,signal:AbortSignal,providers:PreparedProviders,previous?:CriteriaPlan){

 return planCriteriaTurn(messages,language,signal,true,previous,providers.generate,providers.trace,concepts=>providers.profile ? providers.profile.measure("catalogue",()=>preparedCatalogueContext(db,ref.generation,ref.id,concepts)) : preparedCatalogueContext(db,ref.generation,ref.id,concepts),providers.decide);
}

export async function planPrepared(...args: Parameters<typeof planPreparedTurn>) {
 return (await planPreparedTurn(...args)).plan;
}
