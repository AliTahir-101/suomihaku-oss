import test from "node:test";
import assert from "node:assert/strict";
import { requestErrorFrame } from "../../src/lib/brain/search-failure";
import { createSearchProfile } from "../../src/lib/brain/search-profile";

const diagnostic={provider:"openai",phase:"fetch",failure:"http",httpStatus:401,finishReason:null,refusal:false};

void test("nonadmin errors expose only a closed code: provider failures become the friendly traffic frame",()=>{
  const hostile=new Proxy({}, {ownKeys(){throw Error("secret");}});
  for (const value of [diagnostic,hostile,undefined]) {
    assert.deepEqual(requestErrorFrame(false,false,value),{type:"error",code:value===diagnostic?"provider":"request"});
    assert.deepEqual(requestErrorFrame(false,true,value),{type:"error",code:"timeout"});
  }
  for (const failure of ["network","body","provider-json","incomplete"])
    assert.deepEqual(requestErrorFrame(false,false,{...diagnostic,failure}),{type:"error",code:"provider"});
  assert.deepEqual(requestErrorFrame(false,false,{...diagnostic,failure:"schema"}),{type:"error",code:"request"});
});
void test("only a validated admin diagnostic accompanies the existing terminal error",()=>{
  assert.deepEqual(requestErrorFrame(true,false,diagnostic),{type:"error",code:"provider",diagnostic});
  assert.deepEqual(requestErrorFrame(true,true,diagnostic),{type:"error",code:"timeout",diagnostic});
  for (const value of [undefined,null,{...diagnostic,provider:"private-key-canary"},{...diagnostic,httpStatus:999},{...diagnostic,prompt:"private-key-canary"}])
    assert.deepEqual(requestErrorFrame(true,false,value),{type:"error",code:"request"});
});
void test("request profiles bind fixed diagnostic fields to the identical terminal exception",async()=>{
  const a=createSearchProfile("a",()=>{}),b=createSearchProfile("b",()=>{});
  const original=Error("private-key-canary"),unrelated=Error("private-key-canary");
  a.recordModelFailure(original,diagnostic);
  assert.deepEqual(a.modelFailure(original),diagnostic);
  assert.equal(a.modelFailure(unrelated),undefined);
  assert.equal(b.modelFailure(original),undefined);
  const view=a.modelFailure(original)!;
  view.httpStatus=500;
  assert.deepEqual(a.modelFailure(original),diagnostic);
  await assert.rejects(a.measure("model-provider",async()=>{throw original;}),error=>error===original);
  assert.ok(!JSON.stringify(requestErrorFrame(true,false,a.modelFailure(original))).includes("canary"));
});
void test("invalid diagnostics and primitives cannot create or replace a stored failure",()=>{
  const profile=createSearchProfile("bounded",()=>{}),original=Error("original"),later=Error("later");
  profile.recordModelFailure("original",diagnostic);
  profile.recordModelFailure(original,{...diagnostic,secret:"canary"});
  assert.equal(profile.modelFailure(original),undefined);
  profile.recordModelFailure(original,diagnostic);
  profile.recordModelFailure(later,{...diagnostic,httpStatus:500,secret:"canary"});
  assert.equal(profile.modelFailure(later),undefined);
  assert.deepEqual(profile.modelFailure(original),diagnostic);
  assert.equal(profile.modelFailure(undefined),undefined);
});
void test("a later real model failure replaces only that request's earlier handled failure",()=>{
  const profile=createSearchProfile("latest",()=>{}),handled=Error("handled"),terminal=Error("terminal");
  assert.equal(profile.modelFailure(undefined),undefined);
  profile.recordModelFailure(handled,diagnostic);
  profile.recordModelFailure(terminal,{...diagnostic,httpStatus:429});
  assert.equal(profile.modelFailure(handled),undefined);
  assert.deepEqual(profile.modelFailure(terminal),{...diagnostic,httpStatus:429});
});
