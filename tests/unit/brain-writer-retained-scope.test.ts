import test from "node:test";
import assert from "node:assert/strict";
import { writeEvidenceAnswer } from "../../src/lib/brain/evidence-writer";
import { renderCriteriaCoverage, type CriterionOutcome } from "../../src/lib/brain/criteria-executor";
import { scopedRequestMessages } from "../../src/lib/brain/request-context";
import type { BrainLanguage } from "../../src/lib/brain/answer";

// Synthetic source facts and verdicts isolate data flow, not real legal advice
// or the semantic reliability of a live model.
const web=[{url:"https://migri.fi/en/fixture",title:"Synthetic guidance",quote:"The applicant applies from abroad. The employer supplies employment terms.",passages:["The applicant applies from abroad. The employer supplies employment terms."],retrievedAt:"2026-11-05",sourceUpdatedAt:null,savedState:"snapshot" as const,scopeVerified:true as const}];
const newest="Please explain the next steps for this situation.";
const anchors=["I am applying from abroad.","I am the applicant.","Include the employer duties.","Keep the application and identity steps separate."];

for(const language of ["en","fi","sv","ru"] as BrainLanguage[])void test(`all retained user constraints reach writing AND verification in ${language}`,async()=>{
 const messages=scopedRequestMessages(newest,{currentRequest:newest,retained:anchors.map((quote,turn)=>({turn,quote,constraint:quote}))});
 let calls=0;
 const answer=await writeEvidenceAnswer([],web,messages,language,AbortSignal.timeout(5000),true,async(system,history)=>{
  calls++;const input=JSON.parse(history[0].content);
  assert.equal(input.question.current,newest);
  assert.deepEqual(input.question.previous,anchors.map(content=>({role:"user",content})),"an older unchanged circumstance must not disappear after retrieval");
  return system.startsWith("Validate")
   ? {valid:true,issues:[],reason:"Synthetic supported answer",grounded:true,relevant:true,natural:true,coverageAccurate:true,rolesPreserved:true}
   : {coverage:"complete",blocks:[{kind:"paragraph",headers:[],rows:[{cells:["The applicant applies from abroad; the employer supplies employment terms."],evidence:[1]}]}]};
 });
 assert.equal(calls,2);assert.match(answer.markdown,/applies from abroad/);assert.equal(answer.sources[0].url,web[0].url);
});

void test("a new topic keeps superseded history and assistant content out of both writer stages",async()=>{
 const current="How does the new procedure work?";
 const messages=scopedRequestMessages(current,{currentRequest:current,retained:[]});let calls=0;
 await writeEvidenceAnswer([],web,messages,"en",AbortSignal.timeout(5000),true,async(system,history)=>{
  calls++;const input=JSON.parse(history[0].content);assert.deepEqual(input.question,{previous:[],current});
  return system.startsWith("Validate")?{valid:true,issues:[],reason:"fixture",grounded:true,relevant:true,natural:true,coverageAccurate:true,rolesPreserved:true}:{coverage:"partial",blocks:[{kind:"paragraph",headers:[],rows:[{cells:["The employer supplies employment terms."],evidence:[1]}]}]};
 });assert.equal(calls,2);
});

void test("separate missing procedures stay identifiable even when they share the same failure status",()=>{
 const outcomes:CriterionOutcome[]=[{need:"Apply for a permit",concept:"guidance.saved",status:"evidence",periods:[],caveat:"fixture"},{need:"Apply for a tax card",concept:"guidance.saved",status:"no-evidence",periods:[],caveat:"fixture"},{need:"Apply for a benefit",concept:"guidance.saved",status:"no-evidence",periods:[],caveat:"fixture"}];
 for(const language of ["en","fi","sv","ru"] as BrainLanguage[]){const note=renderCriteriaCoverage(outcomes,language);assert.match(note,/Apply for a tax card:/);assert.match(note,/Apply for a benefit:/);assert.doesNotMatch(note,/Apply for a permit/);assert.doesNotMatch(note,/\| ---/);}
});

void test("unfulfilled task labels remain escaped prose",()=>{
 const note=renderCriteriaCoverage([{need:"[open](https://example.invalid) <script> **task**\nnext",concept:"guidance.saved",status:"budget",periods:[],caveat:"fixture"}],"en");
 assert.match(note,/\\\[open\\\]/);assert.match(note,/\\<script\\>/);assert.doesNotMatch(note,/\n/);assert.match(note,/not checked/i);
});
