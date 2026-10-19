import test from "node:test";
import assert from "node:assert/strict";
import { checkedWebPlan } from "../../src/lib/brain/web-plan";
void test("model-identified facility inventories cannot become database-only totals", () => {
 const result=checkedWebPlan({facilityInventory:true,route:"database",query:"library locations Helsinki",finnishQuery:"Helsingin kirjastot",terms:["libraries","Helsinki"],action:false,statisticsQuestion:""},[{role:"user",content:"How many libraries are in Helsinki?"}]);
 assert.equal(result.route,"both");
 assert.match(result.statisticsQuestion,/non-exhaustive/);
 assert.throws(()=>checkedWebPlan({...result,facilityInventory:"true"}),/WEB_PLAN/);
});

void test("discovery does not inherit inventory requirements and invalid intents are rejected", () => {
 const base={route:"both",query:"hospital locations Jyvaskyla",terms:["hospital","Jyvaskyla"],action:false,statisticsQuestion:"Find hospital contacts in Jyväskylä",facilityInventory:true};
 const discovery=checkedWebPlan({...base,facilityIntent:"discover"});
 assert.equal(discovery.facilityInventory,false);
 assert.equal(discovery.route,"both");
 assert.equal(checkedWebPlan({...base,facilityIntent:"count",facilityInventory:false}).facilityInventory,true);
 assert.throws(()=>checkedWebPlan({...base,facilityIntent:"anything"}),/WEB_PLAN/);
});

void test("planner context carries canonical municipality names across language follow-ups", async () => {
 const {planMessages}=await import('../../src/lib/brain/web-plan');
 const input=JSON.parse(planMessages([{role:'user',content:'Есть ли больницы в Ювяскюля?'},{role:'user',content:'Сколько их всего?'}])[0].content);
 assert.ok(input.recognizedMunicipalities.some((p:{code:string;name:string})=>p.code==='KU179'&&p.name==='Jyväskylä'));
});

void test("provider access guidance can use web without being forced into a directory lookup",()=>{
 const p=checkedWebPlan({facilityIntent:'discover',facilityInventory:false,route:'web',query:'public health care access Jyvaskyla',terms:['health','Jyvaskyla'],action:true,statisticsQuestion:''});
 assert.equal(p.route,'web');assert.equal(p.statisticsQuestion,'');assert.equal(p.facilityInventory,false);
});
