import "server-only";
import { createSearchProfile, type SearchProfile } from "./search-profile";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { Client } from "pg";
import { planPreparedTurn, executePrepared } from "./prepared-session";
import { structuredChat } from "./chat-provider";
import { embeddingRequest, embeddingVectors } from "./embedding-contract";
import { boundedModelJson } from "./model-provider";
import { writeEvidenceAnswer } from "./evidence-writer";
import { renderCriteriaCoverage } from "./criteria-executor";
import { evidencePackets, answerRequirements } from "./evidence-answer";
import { MeasureClarification, measureClarificationText } from "./measure-selection";
import { reserveSearchSpend } from "./chat-settings";
import type { ChatMessage } from "./chat-contract";
import type { ChatMemory } from "./chat-memory";
import type { BrainLanguage } from "./answer";
import { createPreparedTurnBudget, type PreparedTurnStage } from "./prepared-turn-budget";
/** Private admin reader. No activation, import, external search or Jev ranking. */
export async function preparedChat(messages:ChatMessage[],language:BrainLanguage,signal:AbortSignal,admin:boolean,memory?:ChatMemory, profile:SearchProfile=createSearchProfile(crypto.randomUUID()), progress?:(stage:"understand"|"retrieve"|"format"|"verify")=>void) {
 if(!admin || process.env.APP_ENV!=="production" || process.env.BRAIN_ADMIN_CHAT_ENABLED!=="true") throw Error("ADMIN_PREVIEW_ONLY");
 const generation=process.env.BRAIN_PREPARED_GENERATION ?? "",id=process.env.BRAIN_PREPARATION_ID ?? "";
 if(!/^qwen-[a-f0-9]{24}$/.test(generation)|| !/^[a-f0-9]{24}$/.test(id)) throw Error("PREPARATION_CONFIG");
 const connectionString=getCloudflareContext().env.HYPERDRIVE?.connectionString;
 if(!connectionString) throw Error("PREPARATION_DATABASE");
 const db=new Client({connectionString,connectionTimeoutMillis:3000,query_timeout:10000});
 const budget=createPreparedTurnBudget(signal);
 let stage="connect";
 let diagnosticOutcome:"completed"|"failed"="failed";
 const generateFor=(expectedStage:PreparedTurnStage):typeof structuredChat=>async(system,history,schema,child,_admin,tokens,_profile,purpose)=>{budget.consume("model",expectedStage,child);return profile.measure("model",()=>structuredChat(system,history,schema,child,true,tokens,profile,purpose));};
 try {
  profile.enableEvidenceDiagnostics({generation,preparation:id});
  await profile.measure("database-connect",()=>db.connect());
  const providers={generate:generateFor("execution"),profile,embed:async(queries:string[],child:AbortSignal)=>profile.measure("embedding",async()=>{
   budget.consume("embedding","execution",child);const request=embeddingRequest(process.env,queries,"query");
   if(request.provider!=="cloudflare") throw Error("PREPARATION_EMBEDDING_PROVIDER");
   await reserveSearchSpend(true,"embedding",new TextEncoder().encode(request.body).length);
   child.throwIfAborted();
   const response=await fetch(request.url,{method:"POST",headers:request.headers,body:request.body,redirect:"manual",signal:AbortSignal.any([child,AbortSignal.timeout(30000)])});
   return {space:request.space,vectors:embeddingVectors("cloudflare",await boundedModelJson(response,262144),queries.length,1024)};
  })};
  stage="plan";
  budget.enter("planning");
  const {plan,messages:scopedMessages}=await profile.measure("planning",()=>planPreparedTurn(db,{generation,id},messages,language,signal,{...providers,generate:generateFor("planning")},memory?.criteria));
  stage="execute";
  budget.enter("execution");
  progress?.("retrieve");
  const execution=await profile.measure("execution",()=>executePrepared(db,{generation,id},plan,scopedMessages,language,signal,providers));
  const report=answerRequirements(execution.bindings,evidencePackets(execution.data,execution.web,execution.bindings));
  const outcomes=execution.outcomes.map((outcome,index)=>({...outcome,status:report[index].status}));
  stage="narrate";
  budget.enter("narration");
  const answer=execution.data.length||execution.web.length
   ? await profile.measure("narration",()=>writeEvidenceAnswer(execution.data,execution.web,scopedMessages,language,signal,true,generateFor("narration"),progress,execution.outcomes,undefined,profile.evidence,execution.bindings))
   : {markdown:"",sources:[]};
  diagnosticOutcome="completed";
  return {...answer,markdown:[answer.markdown,renderCriteriaCoverage(outcomes,language)].filter(Boolean).join("\n\n"),memory:{version:1 as const,summary:"",selections:[],criteria:plan}};
 }catch(error){
  if(error instanceof MeasureClarification){diagnosticOutcome="completed";return {markdown:measureClarificationText(error.options,language),sources:[],...(memory?{memory}:{})};}
  // Fixed diagnostic fields only: never log messages, SQL, prompts or credentials.
  const sqlState=typeof error==="object" && error && "code" in error && typeof error.code==="string" && /^[0-9A-Z]{5}$/.test(error.code) ? error.code : undefined;
  console.info(JSON.stringify({event:"brain-search-failure",stage,code:"PREPARED_STAGE_FAILED",sqlState,errorType:error instanceof TypeError?"type":error instanceof SyntaxError?"syntax":"other"}));
  throw error;
 }finally{profile.finishEvidenceDiagnostics(signal.aborted?"cancelled":diagnosticOutcome);budget.close();await db.end().catch(()=>{});}
}
