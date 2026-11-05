import test from "node:test";
import assert from "node:assert/strict";
import {createPreparedTurnBudget,preparedTurnCallLimits} from "../../src/lib/brain/prepared-turn-budget";
import {executeCriteria} from "../../src/lib/brain/criteria-executor";
import {writeEvidenceAnswer} from "../../src/lib/brain/evidence-writer";
import {semanticCatalogueVersion} from "../../src/lib/brain/semantic-catalogue";
import type {CriteriaPlan} from "../../src/lib/brain/criteria-plan";

void test("planning and execution cannot consume narration capacity or renew a stage",()=>{
 const budget=createPreparedTurnBudget(new AbortController().signal);
 assert.throws(()=>budget.consume("model","planning"),/TURN_BUDGET_STAGE/);
 budget.enter("planning");
 assert.throws(()=>budget.consume("embedding","planning"),/TURN_BUDGET_STAGE/);
 for(let i=0;i<12;i++)budget.consume("model","planning");
 assert.throws(()=>budget.consume("model","planning"),/TURN_CALL_LIMIT/);
 assert.throws(()=>budget.enter("planning"),/TURN_BUDGET_STAGE/);
 budget.enter("execution");for(let i=0;i<16;i++)budget.consume(i%4?"model":"embedding","execution");
 assert.throws(()=>budget.consume("model","execution"),/TURN_CALL_LIMIT/);
 assert.equal(budget.snapshot().total,28);
 budget.enter("narration");for(let i=0;i<4;i++)budget.consume("model","narration");
 assert.equal(budget.snapshot().total,32);assert.throws(()=>budget.consume("model","narration"),/TURN_CALL_LIMIT/);
 assert.throws(()=>budget.enter("execution"),/TURN_BUDGET_STAGE/);
 assert.throws(()=>budget.consume("embedding","narration"),/TURN_BUDGET_STAGE/);
 assert.deepEqual(preparedTurnCallLimits,{planning:12,execution:16,narration:4,total:32});
});

void test("unused stage slots are not borrowed and failed dispatches keep their consumed slot",async()=>{
 const budget=createPreparedTurnBudget(new AbortController().signal);budget.enter("planning");budget.consume("model","planning");
 try{throw Error("SYNTHETIC_PROVIDER_FAILURE");}catch{/* no refund */}
 budget.enter("execution");budget.enter("narration");
 const starts=await Promise.allSettled(Array.from({length:8},async()=>budget.consume("model","narration")));
 assert.equal(starts.filter(r=>r.status==="fulfilled").length,4);
 assert.deepEqual(budget.snapshot(),{planning:1,execution:0,narration:4,total:5});
 const copy=budget.snapshot();assert.equal(Object.isFrozen(copy),true);
});

void test("actual executor plus writer can verify a repaired draft after maximal planning and retrieval",async()=>{
 const budget=createPreparedTurnBudget(new AbortController().signal);budget.enter("planning");for(let i=0;i<12;i++)budget.consume("model","planning");
 const plan:CriteriaPlan={version:semanticCatalogueVersion,goal:"Synthetic procedures",criteria:["Alpha","Beta","Gamma","Delta"].map((name,index)=>({needIndex:index+1,need:`Procedure ${name}`,concept:"guidance.saved",operation:"explain",direction:"none",areas:[],year:"latest",detail:"",limit:5,timeComparison:"same-period",rankBy:"value",query:`Procedure ${name}`,finnishQuery:`Procedure ${name}`}))};
 budget.enter("execution");
 const execution=await executeCriteria(plan,"en",AbortSignal.timeout(5000),{read:async()=>{throw Error("UNEXPECTED_READ");},corpus:async(c)=>{
  budget.consume("embedding","execution");budget.consume("model","execution");budget.consume("model","execution");budget.consume("model","execution");
  // Two page checks occurred; only one passage bundle was accepted. Four
  // criteria therefore still respect the unchanged four-source result bound.
  return [{url:`https://migri.fi/en/fixture-${c.needIndex}`,title:"Synthetic fixture",quote:"The applicant submits the application.",passages:["The applicant submits the application."],retrievedAt:"2026-11-05",sourceUpdatedAt:null,savedState:"snapshot" as const,scopeVerified:true}];
 }});
 assert.deepEqual(execution.outcomes.map(o=>o.status),["evidence","evidence","evidence","evidence"]);
 assert.equal(execution.web.length,4);budget.enter("narration");let calls=0;
 const result=await writeEvidenceAnswer([],execution.web,[{role:"user",content:"Explain the procedures."}],"en",AbortSignal.timeout(5000),true,async(system)=>{
  budget.consume("model","narration");calls++;
  if(system.startsWith("Validate")){const valid=calls===4;return {valid,issues:valid?[]:["Synthetic first-draft issue"],reason:"Synthetic contract verdict",grounded:valid,relevant:true,natural:true,coverageAccurate:true,rolesPreserved:true};}
  return {coverage:"partial",blocks:[{kind:"paragraph",headers:[],rows:[{cells:["The applicant submits the application."],evidence:[1]}]}]};
 },undefined,execution.outcomes);
 assert.equal(calls,4);assert.equal(budget.snapshot().total,32);
 assert.equal(result.markdown.startsWith("The applicant submits"),true);
});

void test("exhausted execution capacity is disclosed as budget, not as an unavailable source",async()=>{
 const plan:CriteriaPlan={version:semanticCatalogueVersion,goal:"Synthetic procedure",criteria:[{needIndex:1,need:"Apply for a permit",concept:"guidance.saved",operation:"explain",direction:"none",areas:[],year:"latest",detail:"",limit:5,timeComparison:"same-period",rankBy:"value",query:"Permit application",finnishQuery:"Lupahakemus"}]};
 const result=await executeCriteria(plan,"en",AbortSignal.timeout(5000),{read:async()=>{throw Error("UNEXPECTED_READ");},corpus:async()=>{throw Error("TURN_CALL_LIMIT");}});
 assert.equal(result.outcomes[0].status,"budget");assert.equal(result.outcomes[0].failure,undefined);assert.deepEqual(result.web,[]);
});

void test("root and child cancellation prevent new dispatch permits; closed turns reject late work",()=>{
 const root=new AbortController(),child=new AbortController(),budget=createPreparedTurnBudget(root.signal);
 budget.enter("planning");child.abort(Error("CHILD_STOP"));
 assert.throws(()=>budget.consume("model","planning",child.signal),/CHILD_STOP/);assert.equal(budget.snapshot().total,0);
 root.abort(Error("ROOT_STOP"));assert.throws(()=>budget.consume("model","planning"),/ROOT_STOP/);assert.equal(budget.snapshot().total,0);
 const late=createPreparedTurnBudget(new AbortController().signal);late.enter("planning");late.consume("model","planning");
 late.enter("execution");assert.throws(()=>late.consume("model","planning"),/TURN_BUDGET_STAGE/);
 late.close();late.close();
 assert.throws(()=>late.consume("model","execution"),/TURN_BUDGET_STAGE/);assert.throws(()=>late.enter("narration"),/TURN_BUDGET_STAGE/);assert.equal(late.snapshot().total,1);
});
