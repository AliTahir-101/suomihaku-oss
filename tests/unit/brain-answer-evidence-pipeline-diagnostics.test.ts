import assert from "node:assert/strict";
import test from "node:test";
import { createSearchProfile } from "../../src/lib/brain/search-profile";
import { selectPreparedCriterionEvidence } from "../../src/lib/brain/prepared-source-selection";
import { preparedSourceContext } from "../../src/lib/brain/prepared-source-context";
import { preparedCriterionTask } from "../../src/lib/brain/prepared-criterion-task";
import { writeEvidenceAnswer } from "../../src/lib/brain/evidence-writer";
import { checkedModelOutput } from "../../src/lib/brain/openai-schema";
import { sourceManifest, savedPublicIdentity } from "../../src/lib/brain/answer-evidence-diagnostics";
import type { GenerationCandidate } from "../../src/lib/brain/generation-reader";
import type { SearchProfile } from "../../src/lib/brain/search-profile";
import { guidanceWire } from "../fixtures/brain-guidance-wire";
type Mode="absent"|"enabled"|"throwing"|"mutating";
const messages=[{role:"user" as const,content:"How do I apply for this service?"}],binding={generation:"qwen-"+"a".repeat(24),preparation:"b".repeat(24)};
const task=preparedCriterionTask({needIndex:1,query:"How to apply for this service",finnishQuery:"Palvelun hakeminen"});
const candidate:GenerationCandidate={url:"https://www.kela.fi/fixture",title:"Synthetic service",pageContext:"Synthetic public guide",passages:["Default route\nEnrollment happens automatically when the stated conditions apply.","Application route\nSubmit the service application online."],fingerprint:"synthetic",retrievedAt:"2026-10-20T10:28:56.989Z",sourceId:"fixture",language:"en",kind:"webChunks"};
async function run(mode:Mode,retainContext:boolean){
 const logs:string[]=[],requests:unknown[]=[],original=structuredClone(candidate);let selectionCalls=0,writerCalls=0;
 let profile:SearchProfile|undefined;
 if(mode!=="absent"){
  profile=createSearchProfile("3a3b3411-e460-4475-acab-c99fb844c69d",()=>{},()=>0,line=>{if(mode==="throwing")throw Error("SINK");logs.push(line);});profile.enableEvidenceDiagnostics(binding);
  if(mode==="mutating"){const original=profile.evidence;profile.evidence=(raw)=>{const e=raw as Record<string,unknown>;if(Array.isArray(e.sources))e.sources.length=0;original(e);throw Error("SINK");};}
  // Explicit synthetic retrieved/fused fixture. Actual selector and writer below
  // execute unchanged; this is not a real database/retrieval/model quality test.
  try{profile.evidence({stage:"retrieval",criterion:1,branch:"webChunks",queryOrdinal:1,...sourceManifest([candidate])});profile.evidence({stage:"fused",criterion:1,...sourceManifest([candidate])});}catch{/* Deliberately hostile observer fixture. */}
 }
 const signal=AbortSignal.timeout(5000);
 const web=await selectPreparedCriterionEvidence([candidate],preparedSourceContext(messages,task.query),[task.query],signal,{profile,embed:async()=>{throw Error("FORBIDDEN_EMBEDDING");},generate:async(system,history,schema)=>{
  requests.push(structuredClone({system,history,schema}));selectionCalls++;
  return checkedModelOutput(schema,selectionCalls===1?{ids:[0],intent:"procedure",facets:4,personalEligibility:false,requestedActors:[{audience:"individual",role:"applicant",questionIndex:0,requestQuote:"apply for this service"}]}:guidanceWire({taskId:"c1",requestedTask:"procedure",sources:candidate.passages.map((_,id)=>({id,actor:"c1:a0",recipient:"none",as:"applicant",kind:id===0&&!retainContext?"background":"substantive",applies:"direct",audience:"individual",conflict:"none",match:id!==0||retainContext,mode:"case",facets:id!==0||retainContext?4:0}))}));
 }},task);
 const result=await writeEvidenceAnswer([],web,messages,"en",signal,true,async(system,history,schema)=>{
  requests.push(structuredClone({system,history,schema}));writerCalls++;
  const raw=system.startsWith("Validate")?{valid:true,issues:[],grounded:true,relevant:true,natural:true,coverageAccurate:true,rolesPreserved:true,conditionsPreserved:true,reason:"Synthetic passing verdict; not gold quality"}:{coverage:"complete",blocks:[{kind:"paragraph",headers:[],rows:[{cells:["Submit the service application online."],evidence:[1],claimMode:"case",claimRefs:[retainContext?"1:1":"1:0"]}]}]};
  return checkedModelOutput(schema,Object.hasOwn(schema,"anyOf")?{result:raw}:raw,"openai");
 },undefined,undefined,undefined,profile?.evidence);
 profile?.finishEvidenceDiagnostics("completed");assert.deepEqual(candidate,original);
 return{result,requests,selectionCalls,writerCalls,events:logs.map(line=>JSON.parse(line))};
}
void test("recorder absent/enabled/throwing/mutating leaves exact provider requests, call counts and rendered answer unchanged",async()=>{
 const baseline=await run("absent",true);
 for(const mode of ["enabled","throwing","mutating"] as const){const actual=await run(mode,true);assert.deepEqual(actual.result,baseline.result);assert.deepEqual(actual.requests,baseline.requests);assert.equal(actual.selectionCalls,2);assert.equal(actual.writerCalls,2);}
});
void test("fixture distinguishes retrieval→scope exclusion from a retained packet omitted by the draft",async()=>{
 const omitted=savedPublicIdentity(candidate)!.passageRefs[0],excluded=await run("enabled",false),retained=await run("enabled",true);
 assert.ok(excluded.events.find(e=>e.stage==="retrieval").sources[0].passageRefs.includes(omitted));
 assert.equal(excluded.events.find(e=>e.stage==="scope").judgements[0].evidenceKind,"background");
 assert.equal(excluded.events.find(e=>e.stage==="accepted").sources[0].passageRefs.includes(omitted),false);
 assert.equal(excluded.events.find(e=>e.stage==="writer-evidence").packets[0].passageRefs.includes(omitted),false);
 assert.ok(retained.events.find(e=>e.stage==="writer-evidence").packets[0].passageRefs.includes(omitted));
 assert.equal(retained.result.markdown.includes("automatically"),false);assert.equal(retained.events.find(e=>e.stage==="verification").accepted,true);
 // An accepted model verdict is deliberately NOT an independent quality pass.
 assert.equal(retained.events.at(-1).stage,"end");
});
void test("selection provider exception identity and bounded call count are unchanged under throwing diagnostics",async()=>{
 const sentinel=Error("SYNTHETIC_PROVIDER_FAILURE");
 for(const enabled of [false,true]){const profile=createSearchProfile("3a3b3411-e460-4475-acab-c99fb844c69d",()=>{},()=>0,()=>{throw Error("SINK");});if(enabled)profile.enableEvidenceDiagnostics(binding);let calls=0;await assert.rejects(()=>selectPreparedCriterionEvidence([candidate],preparedSourceContext(messages,task.query),[task.query],AbortSignal.timeout(5000),{profile,embed:async()=>{throw Error("FORBIDDEN");},generate:async()=>{calls++;throw sentinel;}},task),error=>error===sentinel);assert.equal(calls,1);}
});
