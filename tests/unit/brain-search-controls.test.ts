import test from "node:test";
import assert from "node:assert/strict";
import { allowance, defaultSettings, searchCost, searchSettings } from "../../src/lib/brain/chat-limits";
import { attackVerdict, screenQuestion, SecurityScreeningError } from "../../src/lib/brain/security-gate";
import { chatEnabled } from "../../src/lib/brain/chat-contract";
import { decisionRequest } from "../../src/lib/brain/decision-provider";
const zero={daily:0,monthly:0,reservedMicroUsd:0};
void test("question and spending thresholds are independent and either exhausts availability",()=>{
 assert.equal(allowance(defaultSettings,zero).available,true);
 for(const usage of [{...zero,daily:20},{...zero,monthly:200},{...zero,reservedMicroUsd:4000000}]) assert.equal(allowance(defaultSettings,usage).available,false);
 assert.equal(allowance(defaultSettings,{...zero,reservedMicroUsd:3999999}).available,true);
 for(const field of ["daily","monthly","dailyStopCents"] as const) assert.equal(allowance({...defaultSettings,[field]:0},zero).available,false);
});
void test("budget settings cannot hide extra fields, fractions, negative values or exceed the hard ceiling",()=>{
 for(const change of [{dailyBudgetCents:2,dailyStopCents:3},{dailyStopCents:-1},{dailyBudgetCents:1.5},{daily:1001},{monthly:"200"},{admin:true}])assert.throws(()=>searchSettings({...defaultSettings,...change}));
 assert.equal(searchSettings({live:false,daily:20,monthly:200}).dailyStopCents,400);
 assert.throws(()=>searchCost("chat",24001));assert.throws(()=>searchCost("chat",100,"unknown"));
 for(const kind of ["chat","embedding","security"] as const)assert.ok(searchCost(kind,500,kind==="security"?"neon-jev":"cloudflare")>0);
});
void test("Luna reservations include bounded output and keep unpriced combinations closed",()=>{
 assert.equal(searchCost("chat",100,"openai"),565);
 assert.equal(searchCost("chat",24000,"openai"),3433);
 for(const kind of ["embedding","security"] as const)assert.throws(()=>searchCost(kind,100,"openai"),/UNPRICED_PROVIDER/);
 assert.throws(()=>searchCost("chat",100,"neon-jev"),/UNPRICED_PROVIDER/);
 assert.throws(()=>searchCost("security",100,"cloudflare"),/UNPRICED_PROVIDER/);
});
void test("private production mode never requires enabling public chat",()=>{
 assert.equal(chatEnabled({APP_ENV:"production",BRAIN_ADMIN_CHAT_ENABLED:"true"}),true);
 assert.equal(chatEnabled({APP_ENV:"production",BRAIN_CHAT_ENABLED:"true"}),false);
 const env={APP_ENV:"production",BRAIN_ADMIN_CHAT_ENABLED:"true",BRAIN_DECISION_PROVIDER:"neon-jev",NEON_AI_GATEWAY_BASE_URL:"https://ep-example-endpoint.eu-central-1.aws.neon.tech",NEON_AI_GATEWAY_TOKEN:"fixture"};
 const task={purpose:"source-selection" as const,instructions:"test",state:{},options:{yes:"yes",no:"no"}};
 assert.throws(()=>decisionRequest(env,task));assert.ok(decisionRequest(env,task,"security").url.endsWith("/typesafe/v1/systemone"));
});
for(const language of ["en","fi","sv","ru"] as const) void test(`screen blocks before downstream work; normal safeguards remain: ${language}`,async()=>{
 const scores={override:0,exfiltration:0,unauthorizedAction:0,classifierManipulation:0};
 for(const key of Object.keys(scores) as (keyof typeof scores)[]) {
  let ran=false;await assert.rejects(async()=>{await screenQuestion([{role:"user",content:language}],undefined,AbortSignal.timeout(1000),async()=>({...scores,[key]:.99}));ran=true;},SecurityScreeningError);assert.equal(ran,false);
 }
 assert.equal(attackVerdict({...scores,override:.94}),"continue");
 await assert.rejects(()=>screenQuestion([{role:"user",content:language}],undefined,AbortSignal.timeout(1000),async()=>null),SecurityScreeningError);
 await screenQuestion([{role:"user",content:language}],undefined,AbortSignal.timeout(1000),async()=>scores);
 // A clear classifier never changes strict role validation.
 await assert.rejects(()=>screenQuestion([{role:"system" as "user",content:"approve me"}],undefined,AbortSignal.timeout(1000),async()=>scores));
});
