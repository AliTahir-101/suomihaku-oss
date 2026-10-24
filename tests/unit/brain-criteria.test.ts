import test from "node:test";
import assert from "node:assert/strict";
import {
  checkedCriteriaPlan,
  canonicalCriteriaPlan,
  criteriaCoverageGroups,
  type Criterion,
  type CriteriaPlan,
} from "../../src/lib/brain/criteria-plan";
import {
  semanticCatalogue,
  semanticCatalogueVersion,
} from "../../src/lib/brain/semantic-catalogue";
import { compileCriterion } from "../../src/lib/brain/criteria-compiler";
import {
  executeCriteria,
  renderCriteriaCoverage,
} from "../../src/lib/brain/criteria-executor";
import { readChatMemory } from "../../src/lib/brain/chat-memory";
const criterion = (patch: Partial<Criterion> = {}): Criterion => ({
  needIndex: 1,
  need: "fewer frost days",
  concept: "weather.frost",
  operation: "rank",
  direction: "lowest",
  areas: [],
  year: "latest",
  detail: "",
  limit: 5,
  timeComparison: "same-period",
  rankBy: "value",
  query: "",
  finnishQuery: "",
  ...patch,
});
const plan = (criteria: Criterion[]): CriteriaPlan => ({
  version: semanticCatalogueVersion,
  goal: "Compare places",
  criteria: criteria.map((c, i) => ({ ...c, needIndex: i + 1 })),
});
const evidence = {
  markdown: "Measured value [1](#source-1)",
  sources: [
    {
      url: "https://en.ilmatieteenlaitos.fi/open-data",
      period: "2025",
      version: "fixture",
    },
  ],
};
void test("catalogue identities unique and strict plan rejects extra instructions, invented bindings and oversized plans", () => {
  assert.equal(
    new Set(semanticCatalogue.map((c) => c.id)).size,
    semanticCatalogue.length,
  );
  for (const c of semanticCatalogue) assert.equal(c.labels.length, 4);
  for (const raw of [
    { ...plan([criterion()]), sql: "select 1" },
    plan([criterion({ concept: "fake" })]),
    plan([criterion(), criterion({ need: "duplicate measure" })]),
    plan([criterion({ areas: ["KU999"] })]),
    plan([criterion({ limit: 21 })]),
    plan(Array(5).fill(criterion())),
    { ...plan([criterion()]), version: "old" },
  ])
    assert.throws(() => checkedCriteriaPlan(raw));
});
void test("semantic criteria compile existing contracts without invented scope or proxy substitutions", () => {
  assert.deepEqual(compileCriterion(criterion()).call, {
    topic: "weather-ranking",
    areas: [],
    year: "latest",
    detail: "frost:lowest:5",
  });
  assert.equal(
    compileCriterion(criterion({ concept: "housing.rent" })).reason,
    "needs-place",
  );
  assert.equal(
    compileCriterion(
      criterion({
        concept: "housing.rent",
        areas: ["KU091"],
        operation: "compare",
      }),
    ).reason,
    "needs-detail",
  );
  assert.equal(
    compileCriterion(criterion({ concept: "jobs.prospects" })).reason,
    "not-modelled",
  );
  assert.equal(
    compileCriterion(criterion({ concept: "weather.sunshine" })).reason,
    "not-modelled",
  );
  assert.equal(
    compileCriterion(criterion({ timeComparison: "previous-year" })).reason,
    "unsupported-operation",
  );
  const migration = compileCriterion(
    criterion({
      concept: "migration.origins",
      direction: "highest",
      timeComparison: "previous-year",
      rankBy: "percent-change",
      limit: 10,
    }),
  ).call;
  assert.ok(migration && "rankBy" in migration);
  assert.equal(migration.rankBy, "percent-change");
});
void test("execution preserves every requirement, distinguishes missing, unsupported and failed", async () => {
  let reads = 0;
  const p = plan([
    criterion(),
    criterion({ concept: "weather.sunshine", need: "sunshine" }),
    criterion({
      concept: "employment.rates",
      need: "employment",
      operation: "compare",
      areas: ["KU091"],
    }),
  ]);
  const result = await executeCriteria(p, "en", AbortSignal.timeout(1000), {
    read: async (call) => {
      reads++;
      if (call.topic === "employment") throw Error("TIMEOUT");
      return evidence;
    },
    corpus: async () => [],
  });
  assert.equal(reads, 2);
  assert.equal(result.data.length, 1);
  assert.deepEqual(
    result.outcomes.map((o) => o.status),
    ["evidence", "not-modelled", "failed"],
  );
  for (const lang of ["en", "fi", "sv", "ru"] as const) {
    const report = renderCriteriaCoverage(result.outcomes, lang);
    const index = ["en", "fi", "sv", "ru"].indexOf(lang);
    assert.ok(
      report.includes(
        semanticCatalogue.find((c) => c.id === "weather.sunshine")!.labels[
          index
        ],
      ),
    );
    assert.ok(
      report.includes(
        semanticCatalogue.find((c) => c.id === "employment.rates")!.labels[
          index
        ],
      ),
    );
  }
});
void test("missing evidence never becomes zero, cancellation is propagated and coverage escapes user text", async () => {
  const result = await executeCriteria(
    plan([criterion({ need: "<img>|bad" })]),
    "en",
    AbortSignal.timeout(1000),
    {
      read: async () => ({ markdown: "Missing", sources: [] }),
      corpus: async () => [],
    },
  );
  assert.equal(result.outcomes[0].status, "no-evidence");
  assert.ok(
    renderCriteriaCoverage(
      result.outcomes.map((o) => ({ ...o, concept: "unmapped" })),
      "en",
    ).includes("\\<img\\>\\|bad"),
  );
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(() =>
    executeCriteria(plan([criterion()]), "en", controller.signal, {
      read: async () => evidence,
      corpus: async () => [],
    }),
  );
});
void test("four-source budget does not silently remove a requirement", async () => {
  const result = await executeCriteria(
    plan([
      criterion(),
      criterion({
        concept: "guidance.saved",
        operation: "explain",
        query: "frost definition",
        finnishQuery: "pakkasen määritelmä",
      }),
    ]),
    "en",
    AbortSignal.timeout(1000),
    {
      read: async () => ({
        ...evidence,
        sources: Array(4).fill(evidence.sources[0]),
      }),
      corpus: async () => {
        throw Error("SHOULD_NOT_RUN");
      },
    },
  );
  assert.equal(result.outcomes[1].status, "budget");
});
void test("criteria survive client memory roundtrip with legacy compatibility and strict validation", () => {
  const memory = {
    version: 1,
    summary: "",
    selections: [],
    criteria: plan([criterion(), criterion({ concept: "weather.sunshine" })]),
  };
  assert.deepEqual(readChatMemory(memory), memory);
  assert.deepEqual(
    readChatMemory({ version: 1, summary: "", selections: [] }),
    { version: 1, summary: "", selections: [] },
  );
  assert.throws(() =>
    readChatMemory({
      ...memory,
      criteria: { ...memory.criteria, sql: "SELECT" },
    }),
  );
});

void test("named weather comparisons do not need an invented preference, rankings still do",()=>{
 const comparison=criterion({concept:"weather.minimum",operation:"compare",direction:"none",areas:["KU091","KU609"],year:"2022"});
 const result=compileCriterion(comparison);
 assert.ok(result.call);
 assert.equal(result.call.topic,"weather-ranking");
 assert.ok("detail" in result.call);
 assert.equal(result.call.detail,"low:lowest:5");
 assert.deepEqual(result.call.areas,comparison.areas);
 assert.equal(compileCriterion({...comparison,operation:"rank",areas:[]}).reason,"needs-detail");
});

void test("overlapping per-place and combined comparisons cannot duplicate a requested measure",()=>{
 const a=criterion({operation:"compare",areas:["KU091"]});
 const b={...a,areas:["KU091","KU853"]};
 assert.throws(()=>checkedCriteriaPlan(plan([a,b])),/OVERLAPPING_CRITERION/);
 assert.doesNotThrow(()=>checkedCriteriaPlan(plan([a,{...a,areas:["KU853"]}])));
 assert.doesNotThrow(()=>checkedCriteriaPlan(plan([a,{...b,year:"2024"}])));
});

void test("canonical comparisons remove covered duplicates without changing query scope",()=>{
 const a=criterion({operation:"compare",areas:["KU091"]});
 const b={...a,areas:["KU853"]};
 const result=canonicalCriteriaPlan(plan([a,b,{...a,areas:["KU091","KU853"]}]));
 assert.equal(result.criteria.length,2);
 assert.deepEqual(result.criteria.map(c=>c.areas),[["KU091"],["KU853"]]);
 assert.equal(canonicalCriteriaPlan(plan([a,{...b,year:"2024"}])).criteria.length,2);
 assert.equal(canonicalCriteriaPlan(plan([a,{...b,concept:"weather.minimum"}])).criteria.length,2);
 assert.equal(canonicalCriteriaPlan(plan([a,{...b,limit:1}])).criteria.length,2);
 assert.throws(()=>canonicalCriteriaPlan({...plan([a]),unsafe:"SQL"}),/CRITERIA_PLAN/);
 assert.throws(()=>checkedCriteriaPlan(plan([a,a])),/MISSING_REQUIREMENT|DUPLICATE/);
});

void test("audit coverage groups equivalent reads without changing execution scope",()=>{
 const a=criterion({operation:"compare",areas:["KU091"]});
 const b={...a,areas:["KU853"]};
 const p=checkedCriteriaPlan(plan([a,b,{...a,year:"2024"}]));
 const coverage=criteriaCoverageGroups(p);
 assert.equal(coverage.length,2);assert.equal(coverage[0].places.length,2);
 assert.deepEqual(coverage[0].criteria,[1,2]);
 assert.deepEqual(p.criteria.map(c=>c.areas),[["KU091"],["KU853"],["KU091"]]);
});

void test("simple guidance uses prose gaps rather than a comparison table in four languages",async()=>{
 const {renderCriteriaCoverage}=await import('../../src/lib/brain/criteria-executor');
 const outcome={need:'Public instructions',concept:'guidance.saved',status:'evidence' as const,periods:['2020-01-01'],caveat:'Limited'};
 for(const language of ['en','fi','sv','ru'] as const){
  assert.equal(renderCriteriaCoverage([outcome],language),'');
  const missing=renderCriteriaCoverage([{...outcome,status:'no-evidence'}],language);
  assert.ok(missing.length>0);assert.ok(!missing.includes('|'));
  assert.ok(renderCriteriaCoverage([outcome,{...outcome,concept:'population.total'}],language).includes('|'));
 }
});

void test("singleton ranking cannot claim a position among municipalities",async()=>{
 const {compileCriterion}=await import('../../src/lib/brain/criteria-compiler');
 const c={needIndex:1,need:'Observed measure',concept:'weather.frost',operation:'rank' as const,direction:'lowest' as const,areas:['KU564'],year:'latest',detail:'',limit:5,timeComparison:'same-period' as const,rankBy:'value' as const,query:'',finnishQuery:''};
 assert.deepEqual(compileCriterion(c),{reason:'unsupported-operation'});
 assert.ok(compileCriterion({...c,operation:'compare'}).call);
 assert.ok(compileCriterion({...c,areas:[]}).call);
});
