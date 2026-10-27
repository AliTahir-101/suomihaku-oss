import test from "node:test";
import assert from "node:assert/strict";
import {reviewQuery,checkedCandidate} from "../../src/lib/brain/generation-reader";
import {reviewCost,REVIEW_LIMIT,TASK_LIMIT,BULK_ALLOCATION,PRIOR_ALLOWANCE} from "../../scripts/brain-production-review-budget";
import {canonical,hash} from "../../scripts/corpus-portable";
import {sourceFingerprint} from "../../src/lib/brain/web-cache-policy";
import {sourceChunks} from "../../src/lib/brain/source-extraction";
const generation="qwen-"+"a".repeat(24),space="cloudflare/@cf/qwen/qwen3-embedding-0.6b/revision/1024/qwen-query-document-v1";
function fixture(){const sections=[{heading:"Public instructions",text:"These public instructions describe an application and its supporting documents. Keep the original reference when contacting the service."}];const payload={row:{url:"https://www.kela.fi/example",title:"Example",language:"en",sections,fingerprint:sourceFingerprint(sections),fetchedAt:"2020-01-01T00:00:00Z"}};return {sourceId:payload.row.url,payload,contentHash:hash(canonical(payload)),passages:sourceChunks(sections).map(text=>({text,textHash:hash(text)}))};}
void test("review reader enforces exact space and SQL-level bounds",()=>{const p=reviewQuery(generation,space,"application guidance",Array(1024).fill(.1),"webChunks");assert.match(p.text,/LIMIT 160/);assert.match(p.text,/LIMIT 40/);assert.match(p.text,/LIMIT 13/);assert.match(p.text,/LIMIT 6/);assert.match(p.text,/state IN \('indexed','validated','active'\)/);assert.ok(!p.text.includes("application guidance"));assert.throws(()=>reviewQuery(generation,space,"query",Array(768).fill(.1),"webChunks"));});
void test("last-good old source remains available with its original date",()=>{const c=checkedCandidate(fixture(),"webChunks");assert.equal(c.retrievedAt,"2020-01-01T00:00:00Z");});
void test("envelope corruption, changed text and source identity fail closed",()=>{let f=fixture();f.payload.row.title="changed";assert.throws(()=>checkedCandidate(f,"webChunks"),/HASH/);f=fixture();f.passages[0].text="unreviewed";f.passages[0].textHash=hash("unreviewed");assert.throws(()=>checkedCandidate(f,"webChunks"),/PASSAGE/);f=fixture();f.sourceId="different";assert.throws(()=>checkedCandidate(f,"webChunks"),/IDENTITY/);});
void test("unknown policy and held PTV sources cannot enter narration",()=>{const f=fixture();f.payload.row.url="https://unapproved.example/page";f.sourceId=f.payload.row.url;f.contentHash=hash(canonical(f.payload));assert.throws(()=>checkedCandidate(f,"webChunks"),/POLICY/);const held={...fixture(),sourceId:"ptv-held"};held.payload={row:{...held.payload.row,id:"ptv-held",status:"held"}} as typeof held.payload;held.contentHash=hash(canonical(held.payload));assert.throws(()=>checkedCandidate(held,"ptvChunks"),/IDENTITY/);});

void test("review reserves bounded maximum output and allocations remain under owner cap",()=>{assert.equal(reviewCost("chat",100),Math.ceil(((100+2048)*.15+512*.5)*1.2));assert.throws(()=>reviewCost("chat",24001));assert.ok(BULK_ALLOCATION+REVIEW_LIMIT+PRIOR_ALLOWANCE<=TASK_LIMIT);});

void test("six verified passages are retained, seventh and corrupted passages fail closed",()=>{
 const f=fixture();
 f.payload.row.sections=Array.from({length:7},(_,i)=>({heading:'Step '+i,text:'Public instructions for step '+i+' with the original supporting documents and reference.'}));
 f.payload.row.fingerprint=sourceFingerprint(f.payload.row.sections);f.contentHash=hash(canonical(f.payload));
 const chunks=sourceChunks(f.payload.row.sections);f.passages=chunks.slice(0,6).map(text=>({text,textHash:hash(text)}));
 assert.equal(checkedCandidate(f,'webChunks').passages.length,6);
 f.passages.push({text:chunks[6],textHash:hash(chunks[6])});assert.throws(()=>checkedCandidate(f,'webChunks'),/PASSAGE/);
 f.passages.pop();f.passages[5].textHash='bad';assert.throws(()=>checkedCandidate(f,'webChunks'),/PASSAGE/);
});
