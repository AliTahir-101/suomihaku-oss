import test from "node:test";
import assert from "node:assert/strict";
import { bulkRequest, estimatedMicroUsd, validateBatch, BATCH_SIZE, type Item, type VectorBatch } from "../../scripts/brain-qwen-bulk";
import { canonical,hash } from "../../scripts/corpus-portable";
const env={...process.env,CF_ACCOUNT_ID:"a".repeat(32),CF_AI_TOKEN:"fixture-not-a-secret"};
const items:Item[]=[{kind:"webChunks",id:"chunk",sourceId:"https://www.espoo.fi/en",text:"Saved public passage",textHash:hash("Saved public passage")}];
function fixture():VectorBatch {return {schema:1,binding:"binding",inputHash:hash(canonical(items)),space:"space",reservation:"reserved",items:[{...items[0],vector:Array(1024).fill(.1)}]};}
void test("offline batch stays bounded and uses the documented document protocol",()=>{
 const r=bulkRequest(env,Array(BATCH_SIZE).fill("Passage"));assert.equal(JSON.parse(r.body).documents.length,16);assert.equal(r.dimensions,1024);assert.match(r.space,/qwen-query-document-v1$/);
 assert.throws(()=>bulkRequest(env,Array(17).fill("a")),/BOUND/);assert.throws(()=>bulkRequest(env,["ä".repeat(1501)]),/BOUND/);assert.throws(()=>bulkRequest(env,[""]),/BOUND/);
});
void test("budget estimate counts UTF-8 bytes and includes per-text overhead and margin",()=>{assert.equal(estimatedMicroUsd(["ä"]),Math.ceil(130*.0118*1.2));assert.ok(estimatedMicroUsd(Array(64).fill("a"))>estimatedMicroUsd(["a".repeat(64)]));});
void test("exact batch validates",()=>assert.doesNotThrow(()=>validateBatch(fixture(),items,"binding","space")));
void test("changed text identity, generation and space fail closed",()=>{
 const b=fixture();assert.throws(()=>validateBatch(b,[{...items[0],text:"changed"}],"binding","space"),/BINDING/);assert.throws(()=>validateBatch(b,items,"changed","space"),/BINDING/);assert.throws(()=>validateBatch(b,items,"binding","other"),/BINDING/);
 b.items[0].sourceId="wrong";assert.throws(()=>validateBatch(b,items,"binding","space"),/IDENTITY/);
});
void test("wrong, invalid and zero vectors cannot be published",()=>{for(const vector of [Array(768).fill(.1),Array(1024).fill(0),Array(1024).fill(NaN)]){const b=fixture();b.items[0].vector=vector;assert.throws(()=>validateBatch(b,items,"binding","space"),/RESPONSE/);}});
