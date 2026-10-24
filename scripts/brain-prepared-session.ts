import { observeSecurityInput, type SecurityModel } from "../src/lib/brain/security-observer";
import type {PassageModel} from "../src/lib/brain/passage-decision";
import {selectJevPassages} from "../src/lib/brain/passage-selection";
/** Review-only combined reader. No HTTP route, activation, crawling or provider credentials. */
import type {Client} from "pg";
import type {DecisionModel} from "../src/lib/brain/decision-provider";
import {selectSourceIds} from "../src/lib/brain/decision-selection";
import {checkPreparedPublication,preparedCatalogueContext} from "../src/lib/brain/prepared-catalogue";
import {planCriteria} from "../src/lib/brain/criteria-planner";
import {executeCriteria} from "../src/lib/brain/criteria-executor";
import {runBrainPlan} from "../src/lib/brain/orchestrator";
import {publicChatAnswer} from "../src/lib/brain/public-chat";
import {isPublicTopic} from "../src/lib/brain/public-chat-contract";
import {planGuidedQuestion} from "../src/lib/brain/question";
import {executeBrainTool} from "../src/lib/brain/tools";
import {formatBrainAnswer,type BrainLanguage} from "../src/lib/brain/answer";
import {citedAnswer} from "../src/lib/brain/chat-result";
import {reviewCandidates,type GenerationCandidate} from "./brain-generation-review-reader";
import type {structuredChat} from "../src/lib/brain/chat-provider";
import type {CriteriaPlan,Criterion} from "../src/lib/brain/criteria-plan";
import type {ChatMessage} from "../src/lib/brain/chat-contract";
import type {WebEvidence} from "../src/lib/brain/web-search";
import {publicQuery,sourcePolicy} from "../src/lib/brain/web-policy";
import {publicSourceContext} from "../src/lib/brain/web-plan";
import {sourceRankPrompt,sourceChoiceSchema,scopedSourceEvidence,rankPreview,distinctSourceContent} from "../src/lib/brain/source-ranking";
export type PreparationRef={generation:string;id:string};
export async function preparedRead<T>(db:Client,ref:PreparationRef,read:(checked:Awaited<ReturnType<typeof checkPreparedPublication>>)=>Promise<T>){
 await db.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
 try{await db.query("SET LOCAL statement_timeout='3000'");await db.query("SET LOCAL transaction_timeout='10s'");const result=await read(await checkPreparedPublication(db,ref.generation,ref.id));await db.query("COMMIT");return result;}catch(e){await db.query("ROLLBACK");throw e;}
}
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
 // Caller must reserve the shared durable budget before any hosted call.
 generate:typeof structuredChat;
 decide?:DecisionModel;
 classifyPassages?:PassageModel;
 inspectInput?:SecurityModel;
 trace?:(event:Record<string,unknown>)=>void;
 embed:(queries:string[],signal:AbortSignal)=>Promise<{space:string;vectors:number[][]}>;
};
/** Fuse rankings across corpus kinds and query languages; neither kind gets first-12 priority. */
export function rankPreparedCandidates(lists:GenerationCandidate[][]){
 if(lists.length>6||lists.some(list=>list.length>12))throw Error("PREPARED_CANDIDATE_BOUND");
 const merged=new Map<string,{candidate:GenerationCandidate;score:number}>();
 for(const list of lists){const seen=new Set<string>();for(const [rank,item] of list.entries()){
  const key=item.url+"|"+item.fingerprint+"|"+item.retrievedAt;if(seen.has(key))continue;seen.add(key);
  const old=merged.get(key);if(old){old.score+=1/(60+rank+1);old.candidate.passages=[...new Set([...old.candidate.passages,...item.passages])].slice(0,6);}
  else merged.set(key,{candidate:{...item,passages:[...item.passages]},score:1/(60+rank+1)});
 }}
 return distinctSourceContent([...merged.values()].sort((a,b)=>b.score-a.score||a.candidate.url.localeCompare(b.candidate.url)).map(v=>v.candidate)).slice(0,12);
}
export async function preparedCorpus(db:Client,ref:PreparationRef,c:Criterion,messages:ChatMessage[],signal:AbortSignal,providers:PreparedProviders):Promise<WebEvidence[]>{
 const linked=await preparedRead(db,ref,async checked=>checked.corpus);
 if(!linked.indexReady)throw Error("PREPARED_CORPUS_INDEX_PENDING");
 const context=publicSourceContext(messages,c.need),queries=[...new Set([context.originalQuery,c.query,c.finnishQuery].filter((v):v is string=>!!v))].slice(0,3).map(publicQuery);
 signal.throwIfAborted();const embeddings=await providers.embed(queries,signal);if(embeddings.space!==linked.space||embeddings.vectors.length!==queries.length)throw Error("PREPARED_QUERY_SPACE");
 const lists:GenerationCandidate[][]=[];
 for(let i=0;i<queries.length;i++)for(const kind of ["webChunks","ptvChunks"] as const){
  signal.throwIfAborted();const found=await reviewCandidates(db,ref.generation,linked.space,queries[i],embeddings.vectors[i],kind);
  providers.trace?.({stage:"hybrid-retrieval",kind,query:queries[i],rejected:found.rejected,truncated:found.truncated,candidates:found.candidates.map(c=>({url:c.url,sourceId:c.sourceId,language:c.language,fingerprint:c.fingerprint}))});
  lists.push(found.candidates.filter(candidate=>sourcePolicy(candidate.url).mode==="adapt"));
 }
 const candidates=rankPreparedCandidates(lists),evidence:WebEvidence[]=[];if(!candidates.length)return evidence;
 providers.trace?.({stage:"hybrid-fused",candidates:candidates.map(c=>({url:c.url,kind:c.kind,language:c.language,fingerprint:c.fingerprint}))});
 const passageContext={question:context.originalQuery,previousAndCurrentQuestions:context.scopeQuestions,queryVariants:queries};
 const selectedCandidates=providers.classifyPassages ? await selectJevPassages(candidates,passageContext,signal,providers.generate,providers.classifyPassages,providers.trace) :
  (await selectSourceIds({...passageContext,candidates:candidates.map((item,id)=>({id,url:item.url,title:rankPreview(item.title,160),preview:item.passages.slice(0,3).map(p=>rankPreview(p,200)).join("\n")}))},candidates.length,2,signal,providers.generate,providers.decide)).map(id=>candidates[id]);
 for(const selected of selectedCandidates){
  const candidate={...selected,passages:selected.passages.map(p=>rankPreview(p,1500))};
  const result=await providers.generate(sourceRankPrompt,[{role:"user",content:JSON.stringify({question:c.query,originalQuestion:context.originalQuery,previousAndCurrentQuestions:context.scopeQuestions,queryVariants:queries,candidates:[{id:0,url:candidate.url,title:candidate.title,pageContext:rankPreview(candidate.pageContext,1000),passages:candidate.passages.map((text,id)=>({id,text}))}]})}],sourceChoiceSchema(1,true,1),signal,true);
  for(const accepted of scopedSourceEvidence(result,[candidate]))evidence.push({url:accepted.url,title:accepted.title,quote:accepted.passages[0],passages:accepted.passages,retrievedAt:accepted.retrievedAt,sourceUpdatedAt:null,savedState:"snapshot"});
 }
 return evidence;
}
export async function executePrepared(db:Client,ref:PreparationRef,plan:CriteriaPlan,messages:ChatMessage[],language:BrainLanguage,signal:AbortSignal,providers:PreparedProviders){
 return executeCriteria(plan,language,signal,{read:call=>preparedStatistics(db,ref,call,language,signal),corpus:(c,s)=>preparedCorpus(db,ref,c,messages,s,providers)});
}
export async function planPrepared(db:Client,ref:PreparationRef,messages:ChatMessage[],language:BrainLanguage,signal:AbortSignal,providers:PreparedProviders,previous?:CriteriaPlan){
 await observeSecurityInput(messages,previous ? {version:1,summary:"",selections:[],criteria:previous} : undefined,signal,providers.inspectInput,providers.trace);
 return planCriteria(messages,language,signal,true,previous,providers.generate,providers.trace,concepts=>preparedRead(db,ref,()=>preparedCatalogueContext(db,ref.generation,ref.id,concepts)),providers.decide);
}
