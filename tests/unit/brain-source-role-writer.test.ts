import test from "node:test";
import assert from "node:assert/strict";
import { writeEvidenceAnswer } from "../../src/lib/brain/evidence-writer";
void test("role mismatch cannot pass narration even when other checks pass",async()=>{
 const web=[{url:"https://www.kela.fi/sickness-allowance",title:"Fixture",quote:"The occupational healthcare provider issues the assessment.",passages:["The occupational healthcare provider issues the assessment."],retrievedAt:"2026-10-20",sourceUpdatedAt:null}];
 const history=[{role:"user" as const,content:"I am employed."},{role:"user" as const,content:"Who issues it?"}];
 let checks=0;
 const answer=await writeEvidenceAnswer([],web,history,"en",AbortSignal.timeout(3000),true,async(system,messages)=>{
  const input=JSON.parse(messages[0].content);
  assert.deepEqual(input.question.previous,[history[0]]);
  if(system.startsWith("Validate")){ checks++; return {valid:true,issues:[],reason:"fixture",grounded:true,relevant:true,natural:true,coverageAccurate:true,rolesPreserved:false}; }
  return {coverage:"complete",blocks:[{kind:"paragraph",headers:[],rows:[{cells:["The employer issues the assessment."],evidence:[1]}]}]};
 });
 assert.equal(checks,2);
 assert.ok(!answer.markdown.includes("The employer issues the assessment."));
});

void test("verifier has evidence rules without writer-only table instructions; failed prose preserves only checked tables",async()=>{
 const data=[{markdown:"Fixture year 2024. Count 42.",tables:[{headers:["Measure","Value"],rows:[["Count","42"]]}],sources:[{url:"https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11re.px/",period:"2024",version:"fixture"}]}];
 const web=[{url:"https://www.kela.fi/sickness-allowance",title:"Fixture",quote:"Public guidance.",passages:["Public guidance."],retrievedAt:"2026-10-20",sourceUpdatedAt:null}];let checks=0;
 const result=await writeEvidenceAnswer(data,web,[{role:"user",content:"Compare and explain"}],"en",AbortSignal.timeout(3000),true,async(system)=>{
 if(system.startsWith("Validate")){checks++;assert.ok(!system.includes("numeric cells are deliberately withheld"));assert.ok(system.includes("rolesPreserved"));return {valid:false,issues:["unsupported"],reason:"fixture",grounded:false,relevant:true,natural:true,coverageAccurate:false,rolesPreserved:false};}
 return {coverage:"partial",blocks:[{kind:"data-table",headers:[],rows:[{cells:["1"],evidence:[1]}]},{kind:"paragraph",headers:[],rows:[{cells:["Unverified prose must disappear."],evidence:[2]}]}]};
 });assert.equal(checks,2);assert.ok(result.markdown.includes("42"));assert.ok(!result.markdown.includes("Unverified prose must disappear."));assert.ok(result.markdown.startsWith("I could not reliably combine"));
});
