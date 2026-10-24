import test from "node:test";
import assert from "node:assert/strict";
import {
  weatherRankingPlan,
  weatherRankingQuery,
  weatherRankingAnswer,
} from "../../src/lib/brain/weather-ranking";
import {
  validateDecision,
  combineEvidence,
} from "../../src/lib/brain/tool-agent";
import { readChatMemory } from "../../src/lib/brain/chat-memory";
import { runBrainPlan } from "../../src/lib/brain/orchestrator";
const publication = {
  build_id: "fixture",
  start_day: "2024-01-01",
  end_day: "2026-10-15",
  published_at: "2026-10-16",
};
const selection = {
  topic: "weather-ranking",
  areas: [],
  year: "latest",
  detail: "frost:lowest:5",
};
void test("weather ranking resolves complete years and validates metric/direction/scope", () => {
  assert.equal(
    weatherRankingPlan(selection, publication).selection.year,
    "2025",
  );
  assert.equal(
    weatherRankingPlan(selection, { ...publication, end_day: "2026-12-31" })
      .selection.year,
    "2026",
  );
  assert.equal(
    weatherRankingPlan({ ...selection, year: "2024" }, publication).days,
    366,
  );
  assert.equal(
    weatherRankingPlan({ ...selection, year: "2026" }, publication).available,
    false,
  );
  assert.equal(
    weatherRankingPlan({ ...selection, year: "2023" }, publication).available,
    false,
  );
  for (const patch of [
    { detail: "frost:lowest:21" },
    { detail: "sunshine:lowest:5" },
    { detail: "frost:asc;DROP:5" },
    { areas: ["KU091", "KU091"] },
    { areas: ["unknown"] },
    { year: "2025Q1" },
    { sql: "SELECT *" },
    { comparison: "previous-year" },
  ])
    assert.throws(() =>
      weatherRankingPlan({ ...selection, ...patch }, publication),
    );
});
void test("all weather measures compile bounded whitelisted SQL with full coverage and stable stations", () => {
  for (const metric of ["frost", "mean", "low", "high", "rain"]) {
    const q = weatherRankingQuery(
      { ...selection, detail: `${metric}:highest:3`, areas: ["KU091"] },
      publication,
    );
    assert.deepEqual(q.values.slice(1), [
      ["Helsinki"],
      "2025-01-01",
      "2025-12-31",
      365,
      4,
    ]);
    assert.match(
      q.text,
      /observed_days=\$5 AND distinct_days=\$5 AND row_days=\$5/,
    );
    assert.match(q.text, /jsonb_array_length\(periods\)>0/);
    assert.match(q.text, /IS DISTINCT FROM latitude/);
    assert.match(q.text, /PARTITION BY region ORDER BY station_id/);
    assert.match(q.text, /ORDER BY value DESC,region,station_id LIMIT \$6/);
    if (metric === "rain") assert.match(q.text, /AND trace_days=0/);
  }
});
void test("weather ranking selection survives tool dispatch and follow-up memory", async () => {
  const call = validateDecision({ action: "tools", calls: [selection] })
    .calls[0];
  const result = {
    markdown: "Evidence [1](#source-1)",
    sources: [
      {
        url: "https://en.ilmatieteenlaitos.fi/open-data",
        period: "2025",
        version: "fixture",
      },
    ],
  };
  await runBrainPlan(call, "en", AbortSignal.timeout(1000), async (input) => {
    assert.equal(input.detail, "frost:lowest:5");
    return result;
  });
  assert.deepEqual(
    readChatMemory(combineEvidence([{ call, result }]).memory)?.selections[0],
    { ...selection, year: "2025" },
  );
});
void test("unavailable full year never fabricates zeros or reads daily data", async () => {
  let calls = 0;
  const db = {
    query: async () => {
      calls++;
      return { rows: [publication] };
    },
  } as unknown as Parameters<typeof weatherRankingAnswer>[0];
  const result = await weatherRankingAnswer(
    db,
    { ...selection, year: "2026" },
    "en",
  );
  assert.equal(calls, 1);
  assert.equal(result.sources.length, 0);
  assert.equal(result.tables, undefined);
});
void test("ranking overflow and publication ambiguity fail closed", async () => {
  const duplicate = {
    query: async () => ({ rows: [publication, publication] }),
  } as unknown as Parameters<typeof weatherRankingAnswer>[0];
  await assert.rejects(
    () => weatherRankingAnswer(duplicate, selection, "en"),
    /INCOMPATIBLE_DATA/,
  );
  let count = 0;
  const overflow = {
    query: async () => ({
      rows: count++ === 0 ? [publication] : Array(7).fill({}),
    }),
  } as unknown as Parameters<typeof weatherRankingAnswer>[0];
  await assert.rejects(
    () => weatherRankingAnswer(overflow, selection, "en"),
    /READ_BUDGET/,
  );
});

void test("named weather observations never claim a nationwide winner in any language",async()=>{
 for(const language of ['en','fi','sv','ru'] as const){
  let calls=0;
  const db={query:async()=>({rows:calls++===0?[publication]:[{region:'Helsinki',name:'Fixture station',station_id:'fixture',value:17,eligible_regions:1}]})} as unknown as Parameters<typeof weatherRankingAnswer>[0];
  const answer=await weatherRankingAnswer(db,{...selection,areas:['KU091']},language);
  assert.equal(answer.tables?.[0].leadingLabels,undefined);
  assert.equal(answer.tables?.[0].rows.length,1);
  assert.ok(!/Leading municipality|kärkikunta|Främsta kommun|Первый муниципалитет/.test(answer.markdown));
  assert.equal(answer.sources[0].period,'2025');
 }
});
