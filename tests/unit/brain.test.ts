import test from "node:test";
import assert from "node:assert/strict";
import { executeBrainTool, validateTool } from "../../src/lib/brain/tools";
import type { Client } from "pg";
const valid = { areas: ["KU091", "KU837"], year: "2025" };
void test("Brain rejects unknown tools, SQL/URL parameters and unbounded selections before reads", async () => {
  let reads = 0;
  const db = {
    query: async () => {
      reads++;
      throw Error("should not read");
    },
  } as unknown as Pick<Client, "query">;
  for (const input of [
    null,
    {},
    { ...valid, sql: "SELECT 1" },
    { ...valid, url: "https://example.com" },
    { ...valid, areas: ["KU091", "KU091"] },
    { ...valid, areas: ["KU091", "KU837", "KU049", "KU092", "KU853"] },
    { ...valid, areas: ["KU000", "KU091"] },
    { ...valid, year: "2025; DROP TABLE x" },
  ])
    await assert.rejects(executeBrainTool(db, "compare_population", input));
  await assert.rejects(executeBrainTool(db, "run_sql", valid));
  assert.equal(reads, 0);
});
void test("Brain population computes exact net change and growth, preserves missing/suppressed", async () => {
  const db = {
    query: async () => ({
      rows: [
        {
          version_id: "v1",
          classification: "alue_23_20260101",
          area_code: "KU091",
          period: "2024",
          value: "100",
          status: "observed",
        },
        {
          version_id: "v1",
          classification: "alue_23_20260101",
          area_code: "KU091",
          period: "2025",
          value: "110",
          status: "preliminary",
        },
        {
          version_id: "v1",
          classification: "alue_23_20260101",
          area_code: "KU837",
          period: "2025",
          value: null,
          status: "suppressed",
        },
      ],
    }),
  } as unknown as Pick<Client, "query">;
  const output = await executeBrainTool(db, "compare_population", valid);
  assert.equal(output.tool, "compare_population");
  const rows = output.rows as Array<{
    population: { value: string | null; status: string };
    netChange: { value: string | null };
    growth: { value: string | null };
  }>;
  assert.equal(rows[0].netChange.value, "10");
  assert.equal(rows[0].growth.value, "10");
  assert.equal(rows[0].population.status, "preliminary");
  assert.equal(rows[1].population.value, null);
  assert.equal(rows[1].population.status, "suppressed");
  assert.equal(rows[1].growth.value, null);
});
void test("Brain stops mixed classifications, versions and overflow", async () => {
  for (const rows of [
    [{ classification: "old" }],
    Array(9).fill({ classification: "alue_23_20260101" }),
    [
      { classification: "alue_23_20260101", version_id: "a" },
      { classification: "alue_23_20260101", version_id: "b" },
    ],
  ]) {
    const db = { query: async () => ({ rows }) } as unknown as Pick<
      Client,
      "query"
    >;
    await assert.rejects(executeBrainTool(db, "compare_population", valid));
  }
});
void test("Brain missing weather never fabricates a zero", async () => {
  const db = { query: async () => ({ rows: [] }) } as unknown as Pick<
    Client,
    "query"
  >;
  const result = await executeBrainTool(db, "compare_weather", valid);
  assert.deepEqual(result.rows, []);
  assert.equal("status" in result && result.status, "unavailable");
});
void test("Brain copies validated selections and accepts both tools", () => {
  for (const name of ["compare_population", "compare_weather"])
    assert.deepEqual(validateTool(name, valid).input, valid);
});

void test("weather tool retains incomplete coverage, trace rain and same-station change rules", async () => {
  let calls = 0;
  const base = {
    region: "Helsinki",
    stationId: "s1",
    name: "Station",
    mean: 5,
    minimum: -10,
    maximum: 25,
    rain: 100,
    frostDays: 20,
    temperatureDays: 365,
    minimumDays: 365,
    maximumDays: 365,
    rainDays: 365,
    traceDays: 0,
  };
  const db = {
    query: async () => ({
      rows:
        ++calls === 1
          ? [
              {
                build_id: "b",
                start_day: "2024-01-01",
                end_day: "2025-12-31",
                published_at: "2026-01-01",
              },
            ]
          : [
              { ...base, period: "2025", traceDays: 1 },
              {
                ...base,
                period: "2024",
                mean: 4,
                temperatureDays: 366,
                minimumDays: 366,
                maximumDays: 366,
                rainDays: 366,
              },
            ],
    }),
  } as unknown as Pick<Client, "query">;
  const result = await executeBrainTool(db, "compare_weather", valid);
  const rows = result.rows as Array<{
    station: unknown;
    metrics: Array<{
      code: string;
      value: number | null;
      delta: number | null;
      complete: boolean;
    }>;
  }>;
  assert.equal(
    rows[0].metrics.find((x) => x.code === "weather-mean")?.delta,
    1,
  );
  assert.equal(
    rows[0].metrics.find((x) => x.code === "weather-rain")?.delta,
    null,
  );
  assert.equal(rows[1].station, null);
  assert.ok(
    rows[1].metrics.every(
      (x) => x.value === null && x.delta === null && !x.complete,
    ),
  );
});

void test("latest population resolves the published year and preserves missing municipalities", async () => {
  const queries: unknown[][] = [];
  const db = {
    query: async (sql: string, args: unknown[]) => {
      queries.push([sql, args]);
      return queries.length === 1
        ? { rows: [{ year: "2024" }] }
        : {
            rows: [
              {
                version_id: "published",
                classification: "alue_23_20260101",
                area_code: "KU091",
                period: "2024",
                value: "110",
                status: "observed",
              },
            ],
          };
    },
  } as unknown as Pick<Client, "query">;
  const result = await executeBrainTool(db, "compare_population", {
    ...valid,
    year: "latest",
  });
  assert.equal(result.selection.year, "2024");
  assert.deepEqual((queries[1][1] as unknown[])[1], ["2024", "2023"]);
  if (result.tool !== "compare_population") throw Error("wrong tool");
  assert.equal(result.rows[0].population.value, "110");
  assert.equal(result.rows[1].population.value, null);
  assert.equal(result.rows[0].growth.value, null);
});
void test("latest with no published data does not fabricate a year or query NaN", async () => {
  let reads = 0;
  const db = {
    query: async () => {
      reads++;
      return { rows: [{ year: null }] };
    },
  } as unknown as Pick<Client, "query">;
  const result = await executeBrainTool(db, "compare_population", {
    ...valid,
    year: "latest",
  });
  assert.equal(reads, 1);
  assert.equal(result.tool, "compare_population");
  assert.equal("source" in result && result.source, null);
  assert.throws(() =>
    validateTool("compare_weather", { ...valid, year: "latest" }),
  );
});
