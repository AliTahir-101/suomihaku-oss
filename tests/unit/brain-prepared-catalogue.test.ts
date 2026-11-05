import test from "node:test";
import assert from "node:assert/strict";
import {checkedPreparedRecord,canonicalPreparation,coverageSummary,preparationPrefix} from "../../src/lib/brain/prepared-catalogue";
import {canonical,hash} from "../../scripts/corpus-portable";
import {planCriteria} from "../../src/lib/brain/criteria-planner";
void test("preparation records use the portable hash contract and reject tampering",()=>{
 const payload={date:"2025-01-01T00:00:00Z",rows:[{z:null,a:3}],missing:false};assert.equal(canonicalPreparation(payload),canonical(payload));
 const value={hash:hash(canonical(payload)),payload};assert.deepEqual(checkedPreparedRecord(JSON.stringify(value)),payload);value.payload.rows[0].a=4;assert.throws(()=>checkedPreparedRecord(JSON.stringify(value)),/HASH/);
 assert.throws(()=>checkedPreparedRecord(" ".repeat(8388609)),/BOUND/);
});
void test("metadata describes observed coverage, preserves missing values and never makes up units",()=>{
 const summary=coverageSummary({dataset:"fixture",version:"v",status:"profiled",rows:3,coverage:[{measure_code:"m",period:"2025",status:"observed",unit:null,areas:["KU091"],rows:2,null_rows:0,source_updated_at:"2025-01-01",retrieved_at:"2025-02-01"},{measure_code:"m",period:"2024",status:"missing",unit:null,areas:["KU049"],rows:1,null_rows:1,source_updated_at:null,retrieved_at:"2025-02-01"}]});
 assert.deepEqual(summary.areaCodes,["KU049","KU091"]);assert.equal(summary.measures[0].areaCount,2);assert.deepEqual(summary.measures[0].units,[null]);assert.equal(summary.measures[0].missingRows,1);assert.match(summary.caveat,/not proof/);assert.deepEqual(summary.measures[0].retrievedAt,["2025-02-01"]);
});
void test("generation and preparation references cannot select arbitrary metadata",()=>{
 assert.throws(()=>preparationPrefix("other","a".repeat(24)),/REFERENCE/);assert.throws(()=>preparationPrefix("qwen-"+"a".repeat(24),"../secret"),/REFERENCE/);
});
for(const [language,question] of [["en","Helsinki population"],["fi","Helsingin väkiluku"],["sv","Helsingfors befolkning"],["ru","Население Хельсинки"]] as const)void test(`checked prepared context reaches the planner in ${language} without changing its catalogue`,async()=>{
 let bound=false,seen=false;
 await assert.rejects(()=>planCriteria([{role:"user",content:question}],language,AbortSignal.timeout(2000),true,undefined,async(system,messages)=>{
  if(system.startsWith("Identify Finnish"))return {matches:[]};
  if(system.startsWith("Resolve the user's current request"))return {currentRequest:question,retained:[]};
  if(system.startsWith("Identify every")){const input=JSON.parse(messages[0].content);assert.equal(bound,true);assert.deepEqual(input.preparedCoverage,{"population.total":{status:"fixture-tested"}});assert.ok(input.catalogue.every((c:{id:string})=>typeof c.id==="string"));seen=true;throw Error("PLANNER_CAPTURED");}
  throw Error("UNEXPECTED_CALL");
 },undefined,async(ids)=>{assert.ok(ids.includes("population.total"));bound=true;return {"population.total":{status:"fixture-tested"}};}),/PLANNER_CAPTURED/);
 assert.ok(seen);
});

void test("combined candidate ranking gives web and PTV equal access without mixing snapshots",async()=>{
 const {rankPreparedCandidates}=await import("../../scripts/brain-prepared-session");
 const candidate=(kind:string,i:number)=>({url:`https://www.espoo.fi/${kind}/${i}`,title:`${kind} ${i}`,passages:[`${kind} ${i}`],pageContext:"",fingerprint:`${kind}-${i}`,retrievedAt:"2025-01-01T00:00:00Z",language:"fi",kind,sourceId:`${kind}-${i}`});
 const web=Array.from({length:12},(_,i)=>candidate("webChunks",i)),ptv=Array.from({length:12},(_,i)=>candidate("ptvChunks",i));
 const ranked=rankPreparedCandidates([web,ptv]);assert.equal(ranked.length,12);assert.equal(ranked.filter(c=>c.kind==="webChunks").length,6);assert.equal(ranked.filter(c=>c.kind==="ptvChunks").length,6);
 const old=web[0],newer={...old,fingerprint:"new",retrievedAt:"2026-01-01T00:00:00Z",passages:["new text"]};const snapshots=rankPreparedCandidates([[old],[newer]]);assert.equal(snapshots.length,2);assert.ok(snapshots.every(c=>c.passages.length===1));
 assert.throws(()=>rankPreparedCandidates([Array(13).fill(old)]),/BOUND/);
});

void test("catalogue uses one checked read-only snapshot and rejects changed publication",async()=>{
 const {preparedCatalogueContext}=await import('../../src/lib/brain/prepared-catalogue');
 const {semanticCatalogueVersion}=await import('../../src/lib/brain/semantic-catalogue');
 const generation='qwen-'+'a'.repeat(24);
 const snapshot={datasets:[],weather:[],ptv:[]};
 const binding={version:1,generation,space:'fixture',archiveHash:'fixture',snapshot};
 const id=hash(canonical(binding)).slice(0,24);
 const envelope=(payload:unknown)=>JSON.stringify({payload,hash:hash(canonical(payload))});
 for(const changed of [false,true]) {
  const queries:string[]=[];
  const db={query:async(sql:string,values?:string[])=>{
   queries.push(sql);
   if(sql.includes('octet_length'))return {rows:[{value:envelope(values![0].endsWith(':binding')?binding:{id,generation,status:'prepared-for-review',semanticCatalogueVersion})}]};
   if(sql.includes('BrainCorpusGeneration'))return {rows:[{space:'fixture',archiveHash:'fixture',state:'indexed'}]};
   if(changed&&sql.includes('StatisticDataset'))return {rows:[{key:'changed'}]};
   return {rows:[]};
  }} as unknown as import('pg').Client;
  if(changed)await assert.rejects(()=>preparedCatalogueContext(db,generation,id,[]),/PUBLICATION_CHANGED/);
  else assert.deepEqual(await preparedCatalogueContext(db,generation,id,[]),{});
  assert.match(queries[0],/REPEATABLE READ READ ONLY/);
  assert.equal(queries.filter(q=>q.includes('StatisticDataset')).length,1);
  assert.equal(queries.at(-1),changed?'ROLLBACK':'COMMIT');
 }
});

void test("query variants retain their best passages within the existing evidence bound", async()=>{
 const {rankPreparedCandidates}=await import('../../src/lib/brain/prepared-session');
 const base={url:'https://www.kela.fi/example',title:'Example',pageContext:'Context',fingerprint:'same',retrievedAt:'2026-01-01',language:'fi',kind:'webChunks',sourceId:'same'};
 const result=rankPreparedCandidates([
  [{...base,passages:['original one','original two','original three']}],
  [{...base,passages:['English one','English two','English three']}],
  [{...base,passages:['Finnish one','Finnish two','Finnish three']}],
 ]);
 assert.equal(result.length,1);
 assert.deepEqual(result[0].passages.slice(0,3),['original one','English one','Finnish one']);
 assert.equal(result[0].passages.length,6);
});

void test("page retrieval retains a lower-ranked alternative within six passages", async()=>{
 const {balancedPassages}=await import('../../src/lib/brain/source-passages');
 const items=['online starting point','replacement only','overview','documents','postal alternative','telephone alternative','overflow'];
 assert.deepEqual(balancedPassages([items],6,9000),items.slice(0,6));
 assert.ok(!balancedPassages([items],6,30).includes('postal alternative'));
});

void test("resolved task queries lead a follow-up without using the display caption",async()=>{
 const {preparedQueries}=await import('../../src/lib/brain/prepared-session');
 const c={need:'Ansöka om ett tillstånd utan e-tjänsten',query:'Apply for a permit offline',finnishQuery:'Luvan hakeminen ilman verkkopalvelua'};
 assert.deepEqual(preparedQueries(c,'Om jag inte kan använda tjänsten?',true),[c.query,c.finnishQuery,'Om jag inte kan använda tjänsten?']);
 assert.equal(preparedQueries({...c,need:'Email me at private@example.com'},'How do I apply?',true)[0],c.query);
 assert.equal(preparedQueries(c,'How do I apply?')[0],'How do I apply?');
 assert.throws(()=>preparedQueries({...c,query:'token secret'},'How do I apply?'),/WEB_QUERY/);
});

void test("source selection can see the sixth alternative without a larger preview",async()=>{
 const {sourceSelectionPreview}=await import('../../src/lib/brain/source-ranking');
 const passages=Array.from({length:6},(_,i)=>'Section '+i+' '+('text '.repeat(100)));
 const preview=sourceSelectionPreview([...passages,'overflow']);
 for(let i=0;i<6;i++)assert.ok(preview.includes('Section '+i));
 assert.ok(preview.length<=605);assert.ok(!preview.includes('overflow'));
});
