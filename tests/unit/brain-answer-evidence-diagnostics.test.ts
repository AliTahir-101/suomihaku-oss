import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import { checkedEvidenceDiagnostic, createEvidenceDiagnosticRecorder, evidenceDiagnosticLimits, savedPublicIdentity, sourceManifest, recordEvidence, recordWriterEvidence, recordVerification } from "../../src/lib/brain/answer-evidence-diagnostics";
import { createSearchProfile } from "../../src/lib/brain/search-profile";
import { evidencePackets } from "../../src/lib/brain/evidence-answer";
const ID="3a3b3411-e460-4475-acab-c99fb844c69d", OTHER="4a3b3411-e460-4475-acab-c99fb844c69d";
const binding={generation:"qwen-"+"a".repeat(24),preparation:"b".repeat(24)};
const source={url:"https://www.kela.fi/fixture",retrievedAt:"2026-10-20T10:28:56.989Z",passages:["Public fixture starting point.","Public fixture alternative."]};
const identity=()=>savedPublicIdentity(source)!;
const event=()=>({stage:"fused",criterion:1,sources:[identity()],omitted:0,incomplete:false});
const hash=(v:string)=>createHash("sha256").update(v).digest("hex");
void test("closed projection rejects unknown/private fields, coercion, getters, symbols and excessive counts",()=>{
 let reads=0;
 const poisoned={...event(),prompt:"PRIVATE_PROMPT",answer:"PRIVATE_ANSWER"};
 assert.equal(checkedEvidenceDiagnostic(poisoned),undefined);
 for(const value of [{...event(),criterion:"1"},{...event(),criterion:5},{...event(),sources:Array(13).fill(identity())},{...event(),sources:[{...identity(),passageRefs:Array(7).fill("a".repeat(64))}]},{...event(),[Symbol("private")]:1}])assert.equal(checkedEvidenceDiagnostic(value),undefined);
 const getter={...event()};Object.defineProperty(getter,"sources",{enumerable:true,get(){reads++;throw Error("PRIVATE");}});assert.equal(checkedEvidenceDiagnostic(getter),undefined);assert.equal(reads,0);
 assert.equal(checkedEvidenceDiagnostic(new Proxy({}, {getOwnPropertyDescriptor(){throw Error("PRIVATE");}})),undefined);
});
void test("identity hashes only bounded approved public source bytes, not arbitrary query/model text",()=>{
 const saved=identity();assert.deepEqual(saved.passageRefs,source.passages.map(hash));
 assert.equal(savedPublicIdentity({...source,url:"https://private.example/account"}),undefined);
 assert.equal(savedPublicIdentity({...source,passages:["x".repeat(12001)]}),undefined);
 assert.equal(savedPublicIdentity({...source,passages:Array(7).fill("x")}),undefined);
 let reads=0;const getter={...source};Object.defineProperty(getter,"passages",{get(){reads++;return ["PRIVATE"];}});assert.equal(savedPublicIdentity(getter),undefined);assert.equal(reads,0);
});
void test("profiles are disabled by default and request-local across concurrent requests",async()=>{
 const one:string[]=[],two:string[]=[];
 const a=createSearchProfile(ID,()=>{},()=>0,line=>one.push(line)),b=createSearchProfile(OTHER,()=>{},()=>0,line=>two.push(line));
 a.evidence(event());assert.equal(one.length,0);assert.equal(a.evidenceActive(),false);
 a.enableEvidenceDiagnostics(binding);b.enableEvidenceDiagnostics(binding);
 await Promise.all([Promise.resolve().then(()=>a.evidence(event())),Promise.resolve().then(()=>b.evidence(event()))]);
 a.finishEvidenceDiagnostics("completed");b.finishEvidenceDiagnostics("completed");
 assert.ok(one.every(line=>JSON.parse(line).requestId===ID));assert.ok(two.every(line=>JSON.parse(line).requestId===OTHER));assert.equal(one.length,3);assert.equal(two.length,3);
});
void test("invalid input is dropped before serialization and terminal summary reports incomplete capture",()=>{
 const lines:string[]=[],r=createEvidenceDiagnosticRecorder(ID,line=>lines.push(line));r({stage:"start",...binding});
 r({...event(),question:"SYNTHETIC_PRIVATE_CANARY"});r.finish("failed");r.finish("completed");
 assert.equal(lines.length,2);assert.equal(lines.join().includes("SYNTHETIC_PRIVATE_CANARY"),false);const end=JSON.parse(lines.at(-1)!);assert.equal(end.captureComplete,false);assert.equal(end.dropped,1);
});
void test("event and byte budgets emit bounded overflow once and reserve a terminal marker",()=>{
 const lines:string[]=[],r=createEvidenceDiagnosticRecorder(ID,line=>lines.push(line));r({stage:"start",...binding});
 const wide={stage:"retrieval",criterion:1,branch:"webChunks",queryOrdinal:1,sources:Array.from({length:12},(_,i)=>({sourceRef:hash("source"+i),passageRefs:Array.from({length:6},(_,j)=>hash("public"+i+":"+j))})),omitted:0,incomplete:false};
 for(let i=0;i<200;i++)r(wide);
 for(let i=0;i<200;i++)r(event());r.finish("completed");
 assert.ok(lines.reduce((n,line)=>n+Buffer.byteLength(line),0)<=evidenceDiagnosticLimits.bytes);
 const records=lines.map(line=>JSON.parse(line));assert.equal(records.filter(e=>e.stage==="overflow"&&e.partition==="retrieval").length,1);assert.equal(records.filter(e=>e.stage==="overflow"&&e.partition==="provenance").length,1);assert.equal(records.filter(e=>e.stage==="overflow"&&e.partition==="all").length,0);assert.equal(records.at(-1).stage,"end");assert.equal(records.at(-1).captureComplete,false);
});
void test("throwing and malicious-mutating observers do not change caller data or error identity",()=>{
 const before=structuredClone(source),raw=event(),original=structuredClone(raw);
 assert.doesNotThrow(()=>recordEvidence(()=>{throw Error("SINK");},raw));
 recordEvidence(value=>{(value as {sources:unknown[]}).sources.length=0;throw Error("SINK");},raw);
 assert.deepEqual(raw,original);assert.deepEqual(source,before);
 const r=createEvidenceDiagnosticRecorder(ID,()=>{throw Error("SINK");});assert.doesNotThrow(()=>{r({stage:"start",...binding});r(event());r.finish("failed");});
});
void test("writer records exact post-filter public packet hash/bytes and no database payload hash",()=>{
 const web=[{...source,title:"Fixture",quote:source.passages[0],savedState:"snapshot" as const,sourceUpdatedAt:null,scopeVerified:true as const}];
 const privateText="PRIVATE_DATABASE_LABEL";
 const evidence=evidencePackets([{markdown:privateText,sources:[{url:"https://statfin.stat.fi/fixture",period:"2025",version:"fixture"}]}],web);
 const observed:unknown[]=[];recordWriterEvidence(e=>observed.push(e),evidence,web);
 const event=observed[0] as {packets:{packetId:number;mapping:string;packetTextRef:string|null;packetBytes:number|null;passageRefs:string[]}[]};
 assert.equal(event.packets[0].mapping,"database-count-only");assert.equal(event.packets[0].packetTextRef,null);assert.equal(event.packets[0].packetBytes,null);
 assert.equal(event.packets[1].packetTextRef,hash(source.passages.join("\n\n")));assert.equal(event.packets[1].packetBytes,Buffer.byteLength(source.passages.join("\n\n")));assert.deepEqual(event.packets[1].passageRefs,source.passages.map(hash));
 assert.equal(JSON.stringify(observed).includes(privateText),false);assert.equal(JSON.stringify(observed).includes(hash(privateText)),false);
 const changed=structuredClone(evidence);changed[1].text+="extra";observed.length=0;recordWriterEvidence(e=>observed.push(e),changed,web);assert.equal((observed[0] as typeof event).packets[1].mapping,"not-mapped");assert.equal((observed[0] as typeof event).packets[1].packetTextRef,null);
});
void test("verification captures only closed flags/count at actual accepted or rejected branch",()=>{
 const lines:unknown[]=[],verdict={valid:true,grounded:true,relevant:true,natural:true,coverageAccurate:true,rolesPreserved:true,issues:[],reason:"PRIVATE_REASON"};
 recordVerification(e=>lines.push(e),1,verdict,true);assert.equal((lines[0] as {accepted:boolean}).accepted,true);assert.equal(JSON.stringify(lines).includes("PRIVATE_REASON"),false);
 assert.equal(checkedEvidenceDiagnostic({...lines[0] as object,issueCount:1}),undefined);
});
void test("nested getters cannot mutate packet/source input or execute through manifests",()=>{
 let called=0;const rows=[{...source}];Object.defineProperty(rows,"0",{enumerable:true,get(){called++;throw Error("PRIVATE");}});
 assert.deepEqual(sourceManifest(rows),{sources:[],omitted:null,incomplete:true});assert.equal(called,0);
 const packet={id:1,kind:"official" as const,text:"public",sources:[]};Object.defineProperty(packet,"kind",{enumerable:true,get(){called++;throw Error("PRIVATE");}});
 const observed:unknown[]=[];recordWriterEvidence(e=>observed.push(e),[packet],[]);assert.equal(called,0);assert.deepEqual(observed,[{stage:"invalid"}]);
});
void test("first4 writer policy is mirrored with5–8 input rows without silently losing diagnostics",()=>{
 for(const length of [5,6,7,8]){const web=Array.from({length},(_,i)=>({...source,url:"https://www.kela.fi/fixture-"+i,title:"Fixture",quote:source.passages[0],savedState:"snapshot" as const,scopeVerified:true as const,sourceUpdatedAt:null}));const evidence=evidencePackets([],web),out:unknown[]=[];recordWriterEvidence(e=>out.push(e),evidence,web,2);assert.equal(evidence.length,4);assert.equal((out[0] as {packets:unknown[]}).packets.length,4);assert.equal((out[0] as {attempt:number}).attempt,2);}
});
void test("a start-only or mapping-incomplete stream never claims full evidence capture",()=>{
 for(const incomplete of [false,true]){const logs:string[]=[],r=createEvidenceDiagnosticRecorder(ID,line=>logs.push(line));r({stage:"start",...binding});if(incomplete)r({...event(),omitted:null,incomplete:true});r.finish("completed");assert.equal(JSON.parse(logs.at(-1)!).captureComplete,false);}
 let called=0;const forged={toString(){called++;return ID;}};const logs:string[]=[],r=createEvidenceDiagnosticRecorder(forged as unknown as string,line=>logs.push(line));r(event());r.finish("failed");assert.equal(called,0);assert.equal(logs.length,0);
});
