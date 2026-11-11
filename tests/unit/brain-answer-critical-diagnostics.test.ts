import test from "node:test";
import assert from "node:assert/strict";
import { checkedEvidenceDiagnostic, createEvidenceDiagnosticRecorder, evidenceDiagnosticLimits as limits, recordWriterOutcome, type EvidenceRecorder } from "../../src/lib/brain/answer-evidence-diagnostics";
import { writeEvidenceAnswer } from "../../src/lib/brain/evidence-writer";
import type { WebEvidence } from "../../src/lib/brain/web-search";
import { EvidenceRequestLimit } from "../../src/lib/brain/evidence-request-packing";
import { restoreStatementSupportText } from "../../src/lib/brain/statement-support-packing";

const ID="3a3b3411-e460-4475-acab-c99fb844c69d",binding={generation:"qwen-"+"a".repeat(24),preparation:"b".repeat(24)},hash="f".repeat(64);
const identity={sourceRef:hash,passageRefs:Array(6).fill(hash)};
const wide=(stage="fused",criterion=1)=>({stage,criterion,sources:Array(12).fill(identity),omitted:72,incomplete:true,...stage==="retrieval"?{branch:"webChunks",queryOrdinal:3}:{}});
const writer=(attempt:number)=>({stage:"writer-evidence",attempt,packetFormat:"saved-public-join-v1",packets:Array.from({length:8},(_,i)=>({packetId:i+1,kind:"official",sourceRef:hash,passageRefs:Array(6).fill(hash),packetTextRef:hash,packetBytes:12010,mapping:"exact",truncated:false})),unmapped:0});
const verification=(attempt:number)=>({stage:"verification",attempt,accepted:false,issueCount:5,valid:false,grounded:false,relevant:false,natural:false,coverageAccurate:false,rolesPreserved:false});
function critical(r:ReturnType<typeof createEvidenceDiagnosticRecorder>){for(const attempt of[1,2]){r(writer(attempt));r(verification(attempt));recordWriterOutcome(r,attempt,"verification","rejected");}recordWriterOutcome(r,0,"payload","failed",Error("ANSWER_EVIDENCE_LIMIT"));recordWriterOutcome(r,2,"final","fallback");}
void test("maximum four-criterion source/scope sequence cannot displace either writer/verifier/final outcome",()=>{
 const lines:string[]=[],r=createEvidenceDiagnosticRecorder(ID,line=>lines.push(line));r({stage:"start",...binding});
 for(let criterion=1;criterion<=4;criterion++){
  for(let queryOrdinal=1;queryOrdinal<=3;queryOrdinal++)for(const branch of["webChunks","ptvChunks"])r({...wide("retrieval",criterion),branch,queryOrdinal});
  r(wide("fused",criterion));r({...wide("selected",criterion),sources:[identity,identity]});
  for(let page=0;page<2;page++)r({stage:"scope",criterion,sourceRef:hash,judgements:Array.from({length:6},(_,passageIndex)=>({passageIndex,passageRef:hash,evidenceKind:"substantive",applicability:"direct",evidenceAudience:"individual",conflict:"none",scopeMatches:true,binding:{disposition:"accepted",reasons:[],actorOrdinal:1,bound:true,actorAudience:"individual",requestedTask:"procedure"}}))});
  r(wide("accepted",criterion));
 }
 critical(r);r.finish("completed");const events=lines.map(line=>JSON.parse(line)),end=events.at(-1);
 assert.deepEqual(events.filter(e=>e.stage==="writer-evidence").map(e=>e.attempt),[1,2]);assert.deepEqual(events.filter(e=>e.stage==="verification").map(e=>e.attempt),[1,2]);assert.equal(events.filter(e=>e.stage==="writer-outcome"&&e.phase==="final").length,1);assert.equal(end.counts.writerEvidence,2);assert.equal(end.counts.verification,2);assert.equal(end.counts.writerOutcome,4);assert.equal(end.provenanceTruncated,true);assert.equal(end.captureComplete,false);assert.equal(end.globalTruncated,false);
 const bytes=(rows:string[])=>rows.reduce((n,line)=>n+Buffer.byteLength(line),0),ordinary=events.filter(e=>e.sequence!==undefined);
 assert.ok(ordinary.length<=63);assert.ok(lines.length<=67);assert.ok(bytes(lines)<=32768);assert.ok(bytes(lines.filter((_,i)=>["start","writer-evidence","verification","writer-outcome"].includes(events[i].stage)))<=limits.criticalBytes);assert.ok(bytes(lines.filter((_,i)=>["overflow","end"].includes(events[i].stage)))<=limits.summaryBytes);
 assert.equal(events.filter(e=>e.stage==="overflow"&&e.partition==="all").length,0);
});
void test("event slots are independently reserved and duplicate critical floods cannot consume final slot",()=>{
 const lines:string[]=[],r=createEvidenceDiagnosticRecorder(ID,line=>lines.push(line));r({stage:"start",...binding});
 for(let i=0;i<200;i++)r({stage:"accepted",criterion:4,sources:[],omitted:0,incomplete:false});
 for(let i=0;i<1000;i++)r(writer(1));r(writer(2));r(verification(1));r(verification(2));recordWriterOutcome(r,0,"payload","failed");recordWriterOutcome(r,1,"document","failed",Error("ANSWER_REQUIREMENT_SUPPORT"));recordWriterOutcome(r,2,"document","failed",Error("ANSWER_REQUIREMENT_OMITTED"));recordWriterOutcome(r,2,"final","fallback");r.finish("completed");
 const events=lines.map(x=>JSON.parse(x)),end=events.at(-1);assert.equal(end.events,63);assert.equal(end.counts.writerEvidence,2);assert.equal(end.counts.writerOutcome,4);assert.equal(end.dropped,999);assert.equal(end.globalTruncated,false);assert.equal(end.provenanceTruncated,true);assert.equal(end.captureComplete,false);assert.ok(lines.length<=67);assert.ok(lines.reduce((n,l)=>n+Buffer.byteLength(l),0)<=limits.bytes);
});
void test("closed phase/code metadata never invokes error getters or leaks unknown prose",()=>{
 const events:unknown[]=[],r=(e:unknown)=>events.push(e);recordWriterOutcome(r,1,"document","failed",Error("ANSWER_REQUIREMENT_SUPPORT"));recordWriterOutcome(r,1,"document","failed",Error("ANSWER_SHAPE:PRIVATE"));recordWriterOutcome(r,1,"generation","failed",Error("PRIVATE_PROVIDER_BODY"));let reads=0;const error=Error();Object.defineProperty(error,"message",{get(){reads++;return"PRIVATE";}});recordWriterOutcome(r,1,"document","failed",error);
 assert.equal((events[0] as {code:string}).code,"ANSWER_REQUIREMENT_SUPPORT");assert.ok(events.slice(1).every(e=>(e as {code:string}).code==="OTHER"));assert.equal(reads,0);assert.equal(JSON.stringify(events).includes("PRIVATE"),false);
 for(const raw of[{...events[0] as object,code:"PRIVATE"},{...events[0] as object,attempt:"1"},{...events[0] as object,prompt:"PRIVATE"},{...events[0] as object,phase:"final"},{...events[0] as object,[Symbol("private")]:true}])assert.equal(checkedEvidenceDiagnostic(raw),undefined);
 const getter={...events[0] as object};Object.defineProperty(getter,"code",{enumerable:true,get(){reads++;return"OTHER";}});assert.equal(checkedEvidenceDiagnostic(getter),undefined);assert.equal(reads,0);
 const proxy=new Proxy(Error("PRIVATE"),{getPrototypeOf(){throw Error("PRIVATE_PROXY");},getOwnPropertyDescriptor(){throw Error("PRIVATE_PROXY");}});assert.doesNotThrow(()=>recordWriterOutcome(r,1,"document","failed",proxy));assert.equal(JSON.stringify(events).includes("PRIVATE"),false);
});

type Mode="absent"|"enabled"|"saturated"|"throwing"|"mutating";
type Scenario="accepted"|"retry"|"document"|"verification"|"generation"|"payload"|"requirement"|"abort";
const web:WebEvidence[]=[{url:"https://www.kela.fi/fixture",title:"Synthetic public fixture",quote:"Public fixture statement.",passages:["Public fixture statement."],scopeVerified:true,savedState:"snapshot",retrievedAt:"2026-10-20T00:00:00.000Z",sourceUpdatedAt:null}];
const messages=[{role:"user" as const,content:"Explain this public fixture."}];
const verdict={valid:true,issues:[],reason:"PRIVATE_REASON",grounded:true,relevant:true,natural:true,coverageAccurate:true,rolesPreserved:true};
const draft=(evidence=[1])=>({coverage:"complete",blocks:[{kind:"paragraph",headers:[],rows:[{cells:["Public fixture statement."],evidence}]}]});
void test("real packing failures retain closed diagnostic codes without serializing arbitrary error text",()=>{
 let packingError:unknown;try{restoreStatementSupportText([{support:[{id:1,sameTextAsSupport:[1,0]}]}]);}catch(error){packingError=error;}
 assert.ok(packingError instanceof Error);let reads=0;const getter=Error();Object.defineProperty(getter,"message",{get(){reads++;return"CONTEXT_LIMIT:PRIVATE";}});
 for(const [error,expected]of [[new EvidenceRequestLimit(),"CONTEXT_LIMIT"],[packingError,"EVIDENCE_PACKING_INVALID"],[Error("CONTEXT_LIMIT:PRIVATE"),"OTHER"],[Error("EVIDENCE_PACKING_INVALID:PRIVATE"),"OTHER"],[getter,"OTHER"]] as const){
  const lines:string[]=[],recorder=createEvidenceDiagnosticRecorder(ID,line=>lines.push(line));recordWriterOutcome(recorder,1,"verification","failed",error);recorder.finish("completed");
  const event=lines.map(line=>JSON.parse(line)).find(row=>row.stage==="writer-outcome");assert.equal(event.code,expected);assert.equal(event.phase,"verification");assert.equal(lines.join("").includes("PRIVATE"),false);
 }
 assert.equal(reads,0);
});
async function run(mode:Mode,scenario:Scenario){
 const logs:string[]=[],requests:unknown[]=[],controller=new AbortController(),sentinel=Error("ORIGINAL_ABORT"),r=createEvidenceDiagnosticRecorder(ID,line=>{if(mode==="throwing")throw Error("SINK");logs.push(line);});
 const observer:EvidenceRecorder|undefined=mode==="absent"?undefined:mode==="mutating"?e=>{Object.assign(e as object,{private:"PRIVATE"});throw Error("SINK");}:r;
 if(observer){r({stage:"start",...binding});if(mode==="saturated")for(let i=0;i<200;i++)r(wide());}
 let writes=0,checks=0;const rows=scenario==="payload"?Array.from({length:4},(_,i)=>({...web[0],url:"https://www.kela.fi/fixture-"+i,quote:"x".repeat(12000),passages:["x".repeat(12000)]})):web;
 const data=scenario==="requirement"?[{markdown:"Public fixture statement.",sources:[{url:"https://statfin.stat.fi/fixture",period:"2025",version:"fixture"}]}]:[];
 try{const result=await writeEvidenceAnswer(data,rows,messages,"en",controller.signal,true,async(system,history,schema)=>{
  requests.push(structuredClone({system,history,schema}));if(system.startsWith("Validate")){checks++;return scenario==="verification"?{...verdict,valid:false,relevant:false,issues:["PRIVATE_ISSUE"]}:verdict;}
  writes++;if(scenario==="abort"){controller.abort(sentinel);throw Error("PRIVATE_PROVIDER_ERROR");}if(scenario==="generation")throw Error("PRIVATE_PROVIDER_ERROR");if(scenario==="document"||scenario==="retry"&&writes===1)return{coverage:"complete",blocks:[]};return draft(scenario==="requirement"?[2]:[1]);
 },undefined,scenario==="requirement"?[]:undefined,undefined,observer);r.finish("completed");return{result,requests,writes,checks,events:logs.map(l=>JSON.parse(l)),sentinel,error:undefined};}catch(error){r.finish("cancelled");return{result:undefined,requests,writes,checks,events:logs.map(l=>JSON.parse(l)),sentinel,error};}
}
void test("real writer outcomes preserve calls/payloads/results/errors under absent, saturated and hostile sinks",async()=>{
 for(const scenario of["accepted","retry","document","verification","generation","payload","requirement","abort"] as const){const base=await run("absent",scenario);for(const mode of["enabled","saturated","throwing","mutating"] as const){const actual=await run(mode,scenario);assert.deepEqual(actual.result,base.result);assert.deepEqual(actual.requests,base.requests);assert.equal(actual.writes,base.writes);assert.equal(actual.checks,base.checks);if(scenario==="abort")assert.equal(actual.error,actual.sentinel);else assert.equal(actual.error,undefined);}}
});
void test("actual document/requirement, rejected verifier, generation and payload boundaries expose only closed trigger",async()=>{
 for(const [scenario,phase,code,attempt,calls]of[["document","document","ANSWER_SHAPE",2,2],["requirement","requirement","REQUESTED_EVIDENCE_OMITTED",2,2],["verification","verification","VERDICT_REJECTED",2,4],["generation","generation","OTHER",1,1],["payload","payload","ANSWER_EVIDENCE_LIMIT",0,0]] as const){const actual=await run("saturated",scenario),failures=actual.events.filter(e=>e.stage==="writer-outcome"&&e.phase!=="final"),final=actual.events.find(e=>e.stage==="writer-outcome"&&e.phase==="final");assert.ok(failures.some(e=>e.phase===phase&&e.code===code));assert.equal(final.attempt,attempt);assert.equal(final.outcome,"fallback");assert.equal(actual.requests.length,calls);assert.equal(JSON.stringify(actual.events).includes("PRIVATE"),false);}
 const first=await run("enabled","accepted"),second=await run("enabled","retry"),aborted=await run("enabled","abort");assert.equal(first.events.find(e=>e.phase==="final").attempt,1);assert.equal(second.events.find(e=>e.phase==="final").attempt,2);assert.equal(second.events.find(e=>e.phase==="final").outcome,"accepted");assert.equal(aborted.events.find(e=>e.phase==="final").outcome,"thrown");
});
void test("serialized maximum schema reserves include all envelopes and worst terminal/overflow counts",t=>{
 const envelope=(payload:object)=>({event:"brain-answer-evidence",schema:1,requestId:ID,sequence:64,...payload});
 const worstCritical=[envelope({stage:"start",...binding}),...[1,2].flatMap(attempt=>[envelope(writer(attempt)),envelope({...verification(attempt),issueCount:null}),envelope({stage:"writer-outcome",phase:"verification",attempt,outcome:"failed",code:"ANSWER_REQUIREMENT_OMITTED"})]),envelope({stage:"writer-outcome",phase:"payload",attempt:0,outcome:"failed",code:"ANSWER_REQUIREMENT_OMITTED"}),envelope({stage:"writer-outcome",phase:"final",attempt:2,outcome:"accepted",code:"NONE"})];
 for(const row of worstCritical){const{event:_e,schema:_s,requestId:_r,sequence:_q,...payload}=row;void _e;void _s;void _r;void _q;assert.ok(checkedEvidenceDiagnostic(payload));}
 const summaries=[...["retrieval","provenance","all"].map(partition=>({event:"brain-answer-evidence",schema:1,requestId:ID,stage:"overflow",partition,incomplete:true})),{event:"brain-answer-evidence",schema:1,requestId:ID,stage:"end",outcome:"completed",captureComplete:false,events:64,dropped:65535,sinkFailures:65535,retrievalTruncated:false,provenanceTruncated:false,globalTruncated:false,identityIncomplete:false,counts:{retrieval:65535,fused:65535,selected:65535,scope:65535,accepted:65535,writerEvidence:65535,verification:65535,writerOutcome:65535}}];
 const size=(rows:object[])=>rows.reduce((n,row)=>n+Buffer.byteLength(JSON.stringify(row)),0);assert.equal(worstCritical.length,9);assert.ok(size(worstCritical)<=limits.criticalBytes);assert.ok(size(summaries)<=limits.summaryBytes);assert.ok(limits.provenanceBytes+limits.criticalBytes+limits.summaryBytes<=32768);assert.ok(limits.provenanceEvents+limits.criticalEvents+summaries.length<=67);
 t.diagnostic(JSON.stringify({maximumCriticalFamilyBytes:size(worstCritical),allSummaryBytes:size(summaries),allocatedProvenanceBytes:limits.provenanceBytes,maximumTotalLines:limits.provenanceEvents+limits.criticalEvents+summaries.length,totalByteCap:limits.bytes}));
});
void test("empty and pre-generation thrown branches retain exact outcome/error without model work",async()=>{
 const events:unknown[]=[],forbidden=async()=>{throw Error("NO_MODEL_CALL");};await writeEvidenceAnswer([],[],messages,"en",new AbortController().signal,true,forbidden,undefined,undefined,undefined,e=>events.push(e));assert.ok(events.some(e=>(e as {phase:string;outcome:string}).phase==="final"&&(e as {outcome:string}).outcome==="empty"));
 for(const observer of[undefined,()=>{throw Error("SINK");}]){const sentinel=Error("ORIGINAL_GETTER"),row={markdown:"",sources:[]};Object.defineProperty(row,"sources",{get(){throw sentinel;}});await assert.rejects(()=>writeEvidenceAnswer([row],web,messages,"en",new AbortController().signal,true,forbidden,undefined,undefined,undefined,observer),e=>e===sentinel);}
});
