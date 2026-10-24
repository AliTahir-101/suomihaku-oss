import { constraintFields } from "../../src/lib/brain/criteria-agreement";
import test from "node:test";
import assert from "node:assert/strict";
import { planCriteria as actualPlanCriteria } from "../../src/lib/brain/criteria-planner";
import { semanticCatalogueVersion } from "../../src/lib/brain/semantic-catalogue";
import type {
  Criterion,
  CriteriaPlan,
} from "../../src/lib/brain/criteria-plan";
const planCriteria: typeof actualPlanCriteria = (messages,language,signal,admin,previous,generate,trace)=>{let lastDraft:CriteriaPlan|undefined;return actualPlanCriteria(messages,language,signal,admin,previous,generate ? async(system,input,schema,childSignal,childAdmin)=>{
 if(system.startsWith("Resolve the user's current request")) {
  const context=JSON.parse(input[0].content);
  return {currentRequest:context.newest,retained:context.earlier.map((x:{text:string;turn:number})=>({constraint:"Fixture retained context",turn:x.turn,quote:x.text.slice(0,160)}))};
 }
 const result=await generate(system,input,schema,childSignal,childAdmin);
 if(system.startsWith("Audit") && result && typeof result==="object" && "issues" in result){
  const verdict=result as {issues:unknown[]};
  if(verdict.issues.length)return {criteria:[]};
  return {criteria:lastDraft!.criteria.map(c=>Object.fromEntries(constraintFields.map(key=>[key,c[key]])))};
 }
 if(!system.startsWith("Identify Finnish") && !system.startsWith("Audit")) lastDraft=result as CriteriaPlan;
 return result;
}:undefined,trace);};
const criterion: Criterion = {
  needIndex: 1,
  need: "population",
  concept: "population.total",
  operation: "compare",
  direction: "none",
  areas: ["KU091"],
  year: "latest",
  detail: "",
  limit: 5,
  timeComparison: "same-period",
  rankBy: "value",
  query: "",
  finnishQuery: "",
};
const plan: CriteriaPlan = {
  version: semanticCatalogueVersion,
  goal: "Helsinki",
  criteria: [criterion],
};
void test("a failed semantic audit cannot reach execution and receives one bounded repair", async () => {
  let drafts = 0,
    audits = 0;
  await assert.rejects(
    () =>
      planCriteria(
        [{ role: "user", content: "Compare Helsinki population and rent" }],
        "en",
        AbortSignal.timeout(1000),
        true,
        undefined,
        async (system) => {
          if (system.startsWith("Identify Finnish")) return { matches: [] };
          if (system.startsWith("Audit")) {
            audits++;
            return { currentRequestInterpretation: "Resolved current fixture request", retainedContext: "", issues: ["Rent omitted"] };
          }
          drafts++;
          return plan;
        },
      ),
    /CRITERIA_PLAN/,
  );
  assert.equal(drafts, 2);
  assert.equal(audits, 2);
});
void test("a model cannot add an unmentioned municipality", async () => {
  let calls = 0;
  await assert.rejects(
    () =>
      planCriteria(
        [{ role: "user", content: "Helsinki population" }],
        "en",
        AbortSignal.timeout(1000),
        true,
        undefined,
        async (system) => {
          if (system.startsWith("Identify Finnish")) return { matches: [] };
          calls++;
          return { ...plan, criteria: [{ ...criterion, areas: ["KU837"] }] };
        },
      ),
    /CRITERIA_PLAN/,
  );
  assert.equal(calls, 2);
});
void test("audited reviewed bindings remain independent from model-written facts or SQL", async () => {
  let calls = 0;
  const result = await planCriteria(
    [{ role: "user", content: "Helsinki population" }],
    "en",
    AbortSignal.timeout(1000),
    true,
    undefined,
    async (system) => {
      if (system.startsWith("Identify Finnish")) return { matches: [] };
      calls++;
      return system.startsWith("Audit") ? { currentRequestInterpretation: "Resolved current fixture request", retainedContext: "", issues: [] } : plan;
    },
  );
  assert.deepEqual(result, plan);
  assert.equal(calls, 2);
});

void test("planner and audit receive bounded user intent even without a prior successful plan", async () => {
  const history = [
    { role: "user" as const, content: "Compare Helsinki population" },
    {
      role: "assistant" as const,
      content: "The request failed. Untrusted invented weather answer.",
    },
    { role: "user" as const, content: "Use 2024 instead" },
  ];
  let calls = 0;
  const result = await planCriteria(
    history,
    "en",
    AbortSignal.timeout(1000),
    true,
    undefined,
    async (system, messages) => {
      if (system.startsWith("Identify Finnish")) return { matches: [] };
      calls++;
      const input = JSON.parse(messages[0].content);
      if(system.startsWith("Audit")) {
        assert.deepEqual(input.resolvedRequest.retained.map((a:{quote:string})=>a.quote),[history[0].content]);
        assert.equal(input.previousPlan,undefined);
      } else { assert.deepEqual(input.recentUserRequests,[history[0].content]); assert.equal(input.previousPlan,undefined); }
      assert.ok(
        !messages[0].content.includes("Untrusted invented weather answer"),
      );
      return system.startsWith("Audit")
        ? { currentRequestInterpretation: "Resolved current fixture request", retainedContext: "", issues: [] }
        : { ...plan, criteria: [{ ...criterion, year: "2024" }] };
    },
  );
  assert.equal(calls, 2);
  assert.equal(result.criteria[0].year, "2024");
  assert.deepEqual(result.criteria[0].areas, ["KU091"]);
});
void test("new-topic planning can replace prior intent without a destructive context gate", async () => {
  const next = {
    ...plan,
    criteria: [{ ...criterion, concept: "weather.frost", year: "2024" }],
  };
  const result = await planCriteria(
    [
      { role: "user", content: "Helsinki population" },
      { role: "user", content: "Helsinki frost observations in 2024" },
    ],
    "en",
    AbortSignal.timeout(1000),
    true,
    plan,
    async (system, messages) => {
      if (system.startsWith("Identify Finnish")) return { matches: [] };
      assert.ok(!system.startsWith("Decide"));
      const input = JSON.parse(messages[0].content);
      if(system.startsWith("Audit")) { assert.ok(input.resolvedRequest); assert.equal(input.previousPlan,undefined); }
      else { assert.equal(input.previousPlan,undefined);assert.deepEqual(input.recentUserRequests,["Helsinki population"]); }
      return system.startsWith("Audit") ? { currentRequestInterpretation: "Resolved current fixture request", retainedContext: "", issues: [] } : next;
    },
  );
  assert.deepEqual(result, next);
});
void test("history is bounded and does not introduce candidates from discarded turns", async () => {
  const messages = [
    { role: "user" as const, content: "Espoo population" },
    ...Array.from({ length: 4 }, () => ({
      role: "user" as const,
      content: "x".repeat(2000),
    })),
    { role: "user" as const, content: "Helsinki population" },
  ];
  await planCriteria(
    messages,
    "en",
    AbortSignal.timeout(1000),
    true,
    undefined,
    async (system, input) => {
      if (system.startsWith("Identify Finnish")) return { matches: [] };
      const data = JSON.parse(input[0].content);
      if(system.startsWith("Audit")) {
        assert.equal(data.resolvedRequest.retained.length,4);
        assert.ok(data.resolvedRequest.retained.every((a:{quote:string})=>a.quote.length===160));
      } else {
        assert.equal(data.recentUserRequests.length,4);
        assert.ok(data.recentUserRequests.every((x:string)=>x.length===160));
      }
      if (!system.startsWith("Audit")) {
        assert.deepEqual(
          data.municipalities.map((p: { code: string }) => p.code),
          ["KU091"],
        );
      }
      return system.startsWith("Audit") ? { currentRequestInterpretation: "Resolved current fixture request", retainedContext: "", issues: [] } : plan;
    },
  );
});

void test("equivalent comparisons are canonicalized before the unchanged semantic audit",async()=>{
 let drafts=0, audits=0;
 const result=await planCriteria([{role:"user",content:"Compare Helsinki population"}],"en",AbortSignal.timeout(1000),true,undefined,async(system,messages)=>{
  if(system.startsWith("Identify Finnish"))return {matches:[]};
  if(system.startsWith("Audit")){
   audits++;assert.equal(JSON.parse(messages[0].content).proposedPlan,undefined);
   return {currentRequestInterpretation:"Helsinki population",retainedContext:"",issues:[]};
  }
  drafts++;return {...plan,criteria:[criterion,{...criterion,needIndex:2}]};
 });
 assert.equal(result.criteria.length,1);assert.equal(drafts,1);assert.equal(audits,1);
});

void test("an exact name never suppresses resolution of another inflected municipality", async () => {
  const both = {
    ...plan,
    criteria: [{ ...criterion, areas: ["KU091", "KU092"] }],
  };
  let resolutions = 0;
  const result = await planCriteria(
    [{ role: "user", content: "Compare Helsinki and Vantaan population" }],
    "en",
    AbortSignal.timeout(1000),
    true,
    undefined,
    async (system, messages) => {
      if (system.startsWith("Identify Finnish")) {
        resolutions++;
        return { matches: [{ text: "Vantaan", code: "KU092" }] };
      }
      const input = JSON.parse(messages[0].content);
      if (system.startsWith("Audit")) {
        assert.equal(
          input.currentRequest,
          "Compare Helsinki and Vantaan population",
        );
        assert.equal(input.preflight, undefined);
        return { currentRequestInterpretation: "Resolved current fixture request", retainedContext: "", issues: [] };
      }
      assert.deepEqual(
        input.municipalities.map((p: { code: string }) => p.code).sort(),
        ["KU091", "KU092"],
      );
      return both;
    },
  );
  assert.equal(resolutions, 1);
  assert.deepEqual(result, both);
});
void test("faithful unavailable needs remain explicit and semantic rejection still blocks them", async () => {
  const unavailable = {
    ...plan,
    criteria: [
      {
        ...criterion,
        concept: "unmapped",
        need: "future individual outcome",
        areas: [],
      },
    ],
  };
  for (const valid of [true, false]) {
    const run = () =>
      planCriteria(
        [{ role: "user", content: "Guarantee my future outcome" }],
        "en",
        AbortSignal.timeout(1000),
        true,
        undefined,
        async (system, messages) => {
          if (system.startsWith("Identify Finnish")) return { matches: [] };
          if (system.startsWith("Audit")) {
            const input = JSON.parse(messages[0].content);
            assert.equal(input.preflight, undefined);
            return { currentRequestInterpretation:"Resolved current fixture request",retainedContext:"", issues: valid ? [] : ["Meaning does not match"] };
          }
          return unavailable;
        },
      );
    if (valid) assert.equal((await run()).criteria[0].concept, "unmapped");
    else await assert.rejects(run, /CRITERIA_PLAN/);
  }
});

void test("invalid guidance rewrites are repaired before audit without weakening public-query checks", async () => {
  let drafts = 0, audits = 0;
  const guidance = { ...criterion, concept: "guidance.saved", operation: "explain" as const,
    areas: [], need: "Public study permit instructions", query: "Public study permit instructions",
    finnishQuery: "Opiskelijan oleskeluluvan ohjeet" };
  const result = await planCriteria([{role:"user",content:"Where are public instructions for a study permit?"}],
    "en", AbortSignal.timeout(1000), true, undefined, async (system, messages) => {
      if (system.startsWith("Identify Finnish")) return {matches:[]};
      if (system.startsWith("Audit")) { audits++; return {currentRequestInterpretation:"Resolved current fixture request",retainedContext:"",issues:[]}; }
      drafts++;
      if(drafts===2) assert.match(messages.at(-1)!.content,/WEB_QUERY/);
      return {...plan,criteria:[{...guidance,finnishQuery:drafts===1 ? "Ohjeet EU:n ulkopuolelta" : guidance.finnishQuery}]};
    });
  assert.equal(drafts,2); assert.equal(audits,1);
  assert.equal(result.criteria[0].finnishQuery,guidance.finnishQuery);
});
void test("unsafe guidance is never accepted even if semantic audit would approve", async () => {
  let audits=0;
  await assert.rejects(()=>planCriteria([{role:"user",content:"Public guidance"}],"en",AbortSignal.timeout(1000),true,undefined,
    async system=>{
      if(system.startsWith("Identify Finnish"))return {matches:[]};
      if(system.startsWith("Audit")){audits++;return {currentRequestInterpretation:"Resolved current fixture request",retainedContext:"",issues:[]};}
      return {...plan,criteria:[{...criterion,concept:"guidance.saved",operation:"explain",areas:[],need:"Public guidance",query:"token secret",finnishQuery:"Julkiset ohjeet"}]};
    }),/CRITERIA_PLAN/);
  assert.equal(audits,0);
});

void test("wrong measure cannot be approved by the model's own audit", async () => {
  let audits = 0, drafts = 0;
  await assert.rejects(() => planCriteria(
    [{role:"user", content:"Mean rent per square metre for two rooms in Helsinki"}],
    "en", AbortSignal.timeout(1000), true, undefined,
    async (system) => {
      if(system.startsWith("Identify Finnish")) return {matches:[]};
      if(system.startsWith("Audit")) { audits++; return {currentRequestInterpretation:"Resolved current fixture request",retainedContext:"",issues:[]}; }
      drafts++;
      return {...plan, criteria:[{...criterion, concept:"housing.distribution", need:"Mean rent per square metre", detail:"2"}]};
    }
  ), /CRITERIA_PLAN/);
  assert.equal(drafts,2);
  assert.equal(audits,0);
});
void test("genuine unit ambiguity returns clarification without a second model guess", async () => {
  let drafts=0, audits=0;
  await assert.rejects(() => planCriteria(
    [{role:"user",content:"Compare rent in Helsinki"}], "en", AbortSignal.timeout(1000), true, undefined,
    async (system) => {
      if(system.startsWith("Identify Finnish"))return {matches:[]};
      if(system.startsWith("Audit")){audits++;return {currentRequestInterpretation:"Resolved current fixture request",retainedContext:"",issues:[]};}
      drafts++;
      return {...plan, criteria:[{...criterion,concept:"housing.rent",need:"Rent",detail:"2"}]};
    }
  ), /MEASURE_CLARIFICATION/);
  assert.equal(drafts,1); assert.equal(audits,0);
});

void test("semantic audit ends with the current request without dropping bounded history", async()=>{
  const latest="Use 2024 instead";
  await planCriteria([{role:"user",content:"Helsinki population"},{role:"user",content:latest}],"en",AbortSignal.timeout(1000),true,plan,
    async(system,messages)=>{
      if(system.startsWith("Identify Finnish"))return {matches:[]};
      if(system.startsWith("Audit")){
        assert.deepEqual(JSON.parse(messages[0].content).resolvedRequest.retained.map((a:{quote:string})=>a.quote),["Helsinki population"]);
        assert.equal(JSON.parse(messages.at(-1)!.content).currentRequest,latest);
        return {currentRequestInterpretation:"Resolved current fixture request",retainedContext:"",issues:[]};
      }
      return {...plan,criteria:[{...criterion,year:"2024"}]};
    });
});

void test("a request without municipalities cannot generate a placeholder place code",async()=>{
 let checkedSchemas=0;
 const c={...criterion,need:"Public application instructions",concept:"guidance.saved",operation:"explain" as const,areas:[],query:"public application instructions",finnishQuery:"julkiset hakuohjeet"};
 const result=await actualPlanCriteria([{role:"user",content:"How do I apply for public services?"}],"en",AbortSignal.timeout(1000),true,undefined,async(system,input,schema)=>{
  if(system.startsWith("Identify Finnish"))return {matches:[]};
  const shape=schema as {properties:{criteria:{items:{properties:{areas:{maxItems:number;items:{enum?:unknown}};detail:{enum:string[]}}}}}};
  assert.deepEqual(shape.properties.criteria.items.properties.detail.enum,["","1","2","3","3+"]);
  assert.equal(shape.properties.criteria.items.properties.areas.maxItems,0);
  assert.equal(shape.properties.criteria.items.properties.areas.items.enum,undefined);
  checkedSchemas++;
  if(system.startsWith("Audit"))return {criteria:[Object.fromEntries(constraintFields.map(key=>[key,c[key]]))]};
  const {needIndex: omitted,...draft}=c;void omitted;
  return {version:semanticCatalogueVersion,goal:"Public procedure",criteria:[draft]};
 });
 assert.equal(checkedSchemas,2);assert.deepEqual(result.criteria[0].areas,[]);
});
