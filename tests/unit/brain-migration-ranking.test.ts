import test from "node:test";
import assert from "node:assert/strict";
import {
  migrationRankingPlan,
  migrationRankingAnswer,
} from "../../src/lib/brain/migration-ranking";
import { validateDecision } from "../../src/lib/brain/tool-agent";
import type { Client } from "pg";
const selection = {
  topic: "migration-ranking" as const,
  areas: [],
  year: "latest",
  detail: "top:10",
};
void test("national rankings validate scope, period and bounded ordering", () => {
  const p = migrationRankingPlan(selection);
  assert.equal(p.limit, 10);
  assert.equal(p.direction, "DESC");
  for (const c of ["SSS", "X", "ULK", "EUR"])
    assert.ok(!p.countries.includes(c));
  assert.equal(
    migrationRankingPlan({ ...selection, detail: "bottom:20" }).direction,
    "ASC",
  );
  for (const change of [
    { detail: "top:100" },
    { detail: "top:0" },
    { detail: "top:10; DROP TABLE x" },
    { areas: ["KU091"] },
    { year: "2026Q1" },
    { year: "latest;" },
    { sql: "SELECT *" },
  ])
    assert.throws(() => migrationRankingPlan({ ...selection, ...change }));
  assert.equal(
    validateDecision({ action: "tools", calls: [selection] }).calls[0].topic,
    "migration-ranking",
  );
});
void test("four-language results preserve source year and bounded SQL", async () => {
  for (const language of ["en", "fi", "sv", "ru"] as const) {
    let calls = 0;
    const db = {
      query: async (text: string, values: unknown[]) => {
        calls++;
        if (calls === 1) {
          assert.match(text, /LIMIT 1/);
          assert.equal(values[1], "latest");
          return {
            rows: [
              {
                dataset_key: "origins-arrivals-2025-live",
                period: "2025",
                source_url: "https://statfin.stat.fi/example",
                version_id: "fixture",
                source_updated_at: "2026-01-01",
                retrieved_at: "2026-10-18",
              },
            ],
          };
        }
        assert.match(text, /ORDER BY value::numeric DESC,country_code ASC LIMIT \$4/);
        assert.match(text, /status='observed' AND value IS NOT NULL/);
        assert.equal(values[3], 10);
        return { rows: [{ country_code: "356", value: "42", missing: "2" }] };
      },
    } as unknown as Pick<Client, "query">;
    const r = await migrationRankingAnswer(db, selection, language);
    assert.equal(calls, 2);
    assert.equal(r.sources[0].period, "2025");
    assert.equal(r.memory?.selections[0].year, "2025");
    assert.match(r.markdown, /42/);
    assert.match(r.markdown, /#source-1/);
  }
});
