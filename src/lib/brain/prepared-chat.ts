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
import { MeasureClarification, measureClarificationText } from "./measure-selection";
import { reserveSearchSpend } from "./chat-settings";
import type { ChatMessage } from "./chat-contract";
import type { ChatMemory } from "./chat-memory";
import type { BrainLanguage } from "./answer";
/** Private admin reader. No activation, import, external search or Jev ranking. */
export async function preparedChat(messages:ChatMessage[],language:BrainLanguage,signal:AbortSignal,admin:boolean,memory?:ChatMemory, profile:SearchProfile=createSearchProfile(crypto.randomUUID()), progress?:(stage:"understand"|"retrieve"|"format"|"verify")=>void) {
 if(!admin || process.env.APP_ENV!=="production" || process.env.BRAIN_ADMIN_CHAT_ENABLED!=="true") throw Error("ADMIN_PREVIEW_ONLY");
 const generation=process.env.BRAIN_PREPARED_GENERATION ?? "",id=process.env.BRAIN_PREPARATION_ID ?? "";
 if(!/^qwen-[a-f0-9]{24}$/.test(generation)|| !/^[a-f0-9]{24}$/.test(id)) throw Error("PREPARATION_CONFIG");
 const connectionString=getCloudflareContext().env.HYPERDRIVE?.connectionString;
 if(!connectionString) throw Error("PREPARATION_DATABASE");
 const db=new Client({connectionString,connectionTimeoutMillis:3000,query_timeout:10000});
 let calls=0;
 let stage="connect";
 const guard=()=>{signal.throwIfAborted();if(++calls>12) throw Error("TURN_CALL_LIMIT");};
 const generate:typeof structuredChat=async(system,history,schema,child,_admin,tokens)=>{guard();return profile.measure("model",()=>structuredChat(system,history,schema,child,true,tokens,profile));};
 try {
  await profile.measure("database-connect",()=>db.connect());
  const providers={generate,profile,embed:async(queries:string[],child:AbortSignal)=>profile.measure("embedding",async()=>{
   guard();const request=embeddingRequest(process.env,queries,"query");
   if(request.provider!=="cloudflare") throw Error("PREPARATION_EMBEDDING_PROVIDER");
   await reserveSearchSpend(true,"embedding",new TextEncoder().encode(request.body).length);
   child.throwIfAborted();
   const response=await fetch(request.url,{method:"POST",headers:request.headers,body:request.body,redirect:"manual",signal:AbortSignal.any([child,AbortSignal.timeout(30000)])});
   return {space:request.space,vectors:embeddingVectors("cloudflare",await boundedModelJson(response,262144),queries.length,1024)};
  })};
  stage="plan";
  const {plan,messages:scopedMessages}=await profile.measure("planning",()=>planPreparedTurn(db,{generation,id},messages,language,signal,providers,memory?.criteria));
  stage="execute";
  progress?.("retrieve");
  const execution=await profile.measure("execution",()=>executePrepared(db,{generation,id},plan,scopedMessages,language,signal,providers));
  stage="narrate";
  const answer=execution.data.length||execution.web.length
   ? await profile.measure("narration",()=>writeEvidenceAnswer(execution.data,execution.web,scopedMessages,language,signal,true,generate,progress,execution.outcomes))
   : {markdown:"",sources:[]};
  return {...answer,markdown:[answer.markdown,renderCriteriaCoverage(execution.outcomes,language)].filter(Boolean).join("\n\n"),memory:{version:1 as const,summary:"",selections:[],criteria:plan}};
 }catch(error){
  if(error instanceof MeasureClarification) return {markdown:measureClarificationText(error.options,language),sources:[],...(memory?{memory}:{})};
  // Fixed diagnostic fields only: never log messages, SQL, prompts or credentials.
  const sqlState=typeof error==="object" && error && "code" in error && typeof error.code==="string" && /^[0-9A-Z]{5}$/.test(error.code) ? error.code : undefined;
  console.info(JSON.stringify({event:"brain-search-failure",stage,code:"PREPARED_STAGE_FAILED",sqlState,errorType:error instanceof TypeError?"type":error instanceof SyntaxError?"syntax":"other"}));
  throw error;
 }finally{await db.end().catch(()=>{});}
}
