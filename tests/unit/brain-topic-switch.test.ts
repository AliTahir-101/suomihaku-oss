import test from "node:test";
import assert from "node:assert/strict";
import { planCriteriaTurn } from "../../src/lib/brain/criteria-planner";
import { constraintFields } from "../../src/lib/brain/criteria-agreement";
import { semanticCatalogueVersion } from "../../src/lib/brain/semantic-catalogue";
import { scopedRequestMessages } from "../../src/lib/brain/request-context";
import { publicSourceContext } from "../../src/lib/brain/web-plan";
import { executeCriteria } from "../../src/lib/brain/criteria-executor";
import type { Criterion, CriteriaPlan } from "../../src/lib/brain/criteria-plan";
const frost: Criterion = {needIndex:1,need:"Frost days",concept:"weather.frost",operation:"rank",direction:"lowest",areas:[],year:"2025",detail:"",limit:5,timeComparison:"same-period",rankBy:"value",query:"",finnishQuery:""};
const oldPlan: CriteriaPlan={version:semanticCatalogueVersion,goal:"Weather comparison",criteria:[frost]};
const guidance: Criterion={...frost,need:"Student registration requirements",concept:"guidance.saved",operation:"explain",direction:"none",year:"latest",query:"Student registration requirements Finland",finnishQuery:"Opiskelijan rekisteröinti Suomessa"};
const cases = [
 ["en", "i don't like frost days which city should i move to settle ?", "i just moved to finland on study visa what registrations i need to must fulfill", "What about Tampere?"],
 ["fi", "Missä kunnassa on vähiten pakkaspäiviä?", "Muutin juuri Suomeen opiskeluluvalla. Mitä rekisteröintejä minun pitää tehdä?", "Entä Tampere?"],
 ["sv", "Vilken kommun har minst antal frostdagar?", "Jag har just flyttat till Finland med studietillstånd. Vilka registreringar måste jag göra?", "Hur är det med Tammerfors?"],
 ["ru", "В каком муниципалитете меньше всего морозных дней?", "Я только что переехал в Финляндию по студенческой визе. Какие регистрации мне нужно пройти?", "А что насчёт Тампере?"],
] as const;
for (const [language, prior, current, followup] of cases) {
 for (const memory of [true,false]) void test(`${language}: topic switch cannot execute an old statistic (${memory ? "saved plan" : "failed earlier turn"})`, async () => {
  let drafts=0, audits=0;
  const turn=await planCriteriaTurn([{role:"user",content:prior},{role:"assistant",content:"OLD WEATHER TABLE"},{role:"user",content:current}],language,AbortSignal.timeout(2000),true,memory ? oldPlan : undefined,async(system,messages,schema)=>{
   if(system.startsWith("Resolve the user's"))return {currentRequest:current,retained:[]};
   if(system.startsWith("Identify Finnish"))return {matches:[]};
   const input=JSON.parse(messages[0].content);
   assert.deepEqual(input.recentUserRequests,[]);
   assert.equal(input.previousPlan,undefined);
   assert.ok(!messages.some(m=>m.content.includes(prior)||m.content.includes("OLD WEATHER TABLE")));
   const fields=(schema as {properties:{criteria:{items:{properties:{concept:{enum:string[]}}}}}}).properties.criteria.items.properties;
   assert.ok(!fields.concept.enum.includes("weather.frost"));
   if(system.startsWith("Audit")){audits++;return {criteria:[Object.fromEntries(constraintFields.map(k=>[k,guidance[k]]))]};}
   drafts++;
   // Adversarial provider ignores the schema once. Server must reject it before
   // semantic audit or execution, then use the existing single repair attempt.
   return {...oldPlan,criteria:drafts===1 ? [guidance,frost] : [guidance]};
  });
  assert.equal(drafts,2);assert.equal(audits,1);
  assert.deepEqual(turn.plan.criteria.map(c=>c.concept),["guidance.saved"]);
  assert.deepEqual(turn.messages,[{role:"user",content:current}]);
  const sourceContext=publicSourceContext(turn.messages,guidance.query);
  assert.deepEqual(sourceContext.scopeQuestions,[current.replace(/[,;:]/g," ")]);
  let corpus=0;
  await executeCriteria(turn.plan,language,AbortSignal.timeout(2000),{read:async()=>{assert.fail("Old statistical read must not run");},corpus:async()=>{corpus++;return [];}});
  assert.equal(corpus,1);
 });
 void test(`${language}: an anchored municipality follow-up keeps the measure, not the old answer`,async()=>{
  const updated={...frost,operation:"compare" as const,areas:["KU837"],year:"latest"};
  const turn=await planCriteriaTurn([{role:"user",content:prior},{role:"assistant",content:"OLD WEATHER TABLE"},{role:"user",content:followup}],language,AbortSignal.timeout(2000),true,oldPlan,async(system,messages)=>{
   if(system.startsWith("Resolve the user's"))return {currentRequest:followup,retained:[{constraint:"Weather preference",turn:0,quote:prior}]};
   if(system.startsWith("Identify Finnish"))return {matches:[]};
   assert.ok(!messages.some(m=>m.content.includes("OLD WEATHER TABLE")));
   if(system.startsWith("Audit"))return {criteria:[Object.fromEntries(constraintFields.map(k=>[k,updated[k]]))]};
   return {...oldPlan,criteria:[updated]};
  });
  assert.equal(turn.plan.criteria[0].concept,"weather.frost");
  assert.deepEqual(turn.plan.criteria[0].areas,["KU837"]);
  assert.deepEqual(turn.messages,[{role:"user",content:prior},{role:"user",content:followup}]);
 });
}
void test("scoped context preserves chronological user anchors and never trusts resolved prose alone",()=>{
 const current="Where do I register?";
 assert.deepEqual(scopedRequestMessages(current,{currentRequest:"Unanchored invented weather request",retained:[]}),[{role:"user",content:current}]);
 assert.deepEqual(scopedRequestMessages(current,{currentRequest:current,retained:[{constraint:"place",turn:2,quote:"Helsinki"},{constraint:"role",turn:0,quote:"student"},{constraint:"duplicate",turn:2,quote:"Helsinki"}]}),[{role:"user",content:"student"},{role:"user",content:"Helsinki"},{role:"user",content:current}]);
});
