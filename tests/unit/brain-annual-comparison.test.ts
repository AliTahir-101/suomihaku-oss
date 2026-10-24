import test from "node:test";
import assert from "node:assert/strict";
import {
  migrationRankingPlan,
  migrationComparisonQuery,
} from "../../src/lib/brain/migration-ranking";
import {
  validateDecision,
  combineEvidence,
} from "../../src/lib/brain/tool-agent";
import { readChatMemory } from "../../src/lib/brain/chat-memory";
import { runBrainPlan } from "../../src/lib/brain/orchestrator";
import {
  answerSchemaForEvidence,
  checkAnswerDocument,
  evidencePackets,
  renderAnswerDocument,
} from "../../src/lib/brain/evidence-answer";
const selection = {
  topic: "migration-ranking" as const,
  areas: [],
  year: "latest",
  detail: "top:10",
  comparison: "previous-year" as const,
  rankBy: "value" as const,
};
const source = {
  dataset_key: "origins-arrivals-2025-live",
  period: "2025",
  source_url: "https://statfin.stat.fi/example",
  version_id: "current",
  source_updated_at: "2026-01-01",
  retrieved_at: "2026-10-18",
};
void test("annual plans preserve comparisons through validation, read and follow-up memory", async () => {
  const call = validateDecision({ action: "tools", calls: [selection] })
    .calls[0];
  assert.deepEqual(call, selection);
  const answer = {
    markdown: "Published figures [1](#source-1)",
    sources: [{ url: source.source_url, period: "2025", version: "current" }],
  };
  await runBrainPlan(call, "en", AbortSignal.timeout(1000), async (input) => {
    assert.equal(input.comparison, "previous-year");
    assert.equal(input.rankBy, "value");
    return answer;
  });
  const result = combineEvidence([{ call, result: answer }]);
  assert.deepEqual(readChatMemory(result.memory)?.selections[0], {
    ...selection,
    year: "2025",
  });
  for (const change of [
    { comparison: "2020" },
    { rankBy: "value;DROP" },
    { rankBy: "change", comparison: "none" },
    { sql: "SELECT *" },
    { comparison: { toString: () => "previous-year" } },
  ])
    assert.throws(() => migrationRankingPlan({ ...selection, ...change }));
});
void test("comparison SQL keeps exact adjacent years, scope, null safety and bounded ordering", () => {
  for (const rankBy of ["value", "change", "percent-change"] as const) {
    const q = migrationComparisonQuery({ ...selection, rankBy }, source, {
      ...source,
      dataset_key: "origins-arrivals-2024-live",
      period: "2024",
    });
    assert.equal(q.values[6], "2024");
    assert.equal(q.values[3], 10);
    assert.match(q.text, /LEFT JOIN previous_rows/);
    assert.match(q.text, /NULLIF\(previous_value, 0\)/);
    assert.match(q.text, /classification IS NOT DISTINCT FROM/);
    assert.match(q.text, /p.source_url=\$8/);
    assert.match(q.text, /country_code ASC LIMIT \$4/);
    assert.doesNotMatch(q.text, /COALESCE|LAG\(/);
  }
  assert.equal(migrationComparisonQuery(selection, source).values[5], null);
});
void test("server table references retain all 20 ranked rows and five columns with checked citations", () => {
  const tables = [
    {
      headers: ["Country", "2025", "2024", "Change", "Change (%)"],
      rows: Array.from({ length: 20 }, (_, i) => [
        "Country " + i,
        "100",
        "80",
        "+20",
        "+25",
      ]),
    },
  ];
  const packets = evidencePackets(
    [
      {
        markdown:
          tables[0].headers.join(" | ") +
          " | " +
          tables[0].rows.flat().join(" | "),
        sources: [
          { url: source.source_url, period: "2025", version: "v" },
          { url: source.source_url, period: "2024", version: "p" },
        ],
        tables,
      },
    ],
    [],
  );
  const raw = {
    coverage: "complete",
    blocks: [
      {
        kind: "data-table",
        headers: [],
        rows: [{ cells: ["1"], evidence: [1] }],
      },
    ],
  };
  const doc = checkAnswerDocument(raw, packets);
  assert.equal(doc.blocks[0].rows.length, 20);
  assert.equal(doc.blocks[0].headers.length, 5);
  assert.equal(renderAnswerDocument(doc, packets, "en").sources.length, 2);
  for (const mutate of [
    (d: typeof doc) => d.blocks[0].rows.pop(),
    (d: typeof doc) => d.blocks[0].rows[0].cells.splice(2, 1),
    (d: typeof doc) => {
      d.blocks[0].rows[0].cells[1] = "80";
    },
    (d: typeof doc) => {
      d.blocks[0].rows.reverse();
    },
  ]) {
    const bad = structuredClone(doc);
    mutate(bad);
    assert.throws(() => checkAnswerDocument(bad, packets));
  }
  assert.throws(() =>
    checkAnswerDocument(
      {
        ...raw,
        blocks: [{ ...raw.blocks[0], rows: [{ cells: ["2"], evidence: [1] }] }],
      },
      packets,
    ),
  );
});

void test("available table references exclude nonexistent tables and wrong evidence", () => {
  const evidence = evidencePackets(
    [
      {
        markdown: "x",
        sources: [{ url: source.source_url, period: "2025", version: "v" }],
        tables: [{ headers: ["Country", "Moves"], rows: [["A", "1"]] }],
      },
    ],
    [],
  );
  const variants =
    answerSchemaForEvidence(evidence).properties.blocks.items.anyOf;
  const refs = variants.filter(
    (v) =>
      "const" in v.properties.kind && v.properties.kind.const === "data-table",
  );
  assert.equal(refs.length, 1);
  const serialized = JSON.stringify(refs[0]);
  assert.match(serialized, /"const":"1"/);
  assert.equal(
    answerSchemaForEvidence([]).properties.blocks.items.anyOf.length,
    3,
  );
});
void test("numeric signs normalize equivalent notation but never turn a decline into growth", () => {
  const packets = evidencePackets(
    [
      {
        markdown: "Change: −12,5 percent. Increase: +3.5 percent.",
        sources: [{ url: source.source_url, period: "2025", version: "v" }],
      },
    ],
    [],
  );
  const make = (text: string) => ({
    coverage: "complete",
    blocks: [
      {
        kind: "paragraph",
        headers: [],
        rows: [{ cells: [text], evidence: [1] }],
      },
    ],
  });
  assert.doesNotThrow(() =>
    checkAnswerDocument(
      make("Change: -12.5 percent; increase: 3.5 percent."),
      packets,
    ),
  );
  assert.throws(() =>
    checkAnswerDocument(make("Change: +12.5 percent."), packets),
  );
});

void test("duplicate references render one immutable table without losing distinct content", () => {
  const table = { headers: ["Country", "Moves"], rows: [["A", "42"]] };
  const packets = evidencePackets(
    [
      {
        markdown: "A | 42",
        tables: [table],
        sources: [{ url: source.source_url, period: "2025", version: "v" }],
      },
    ],
    [],
  );
  const reference = {
    kind: "data-table",
    headers: [],
    rows: [{ cells: ["1"], evidence: [1] }],
  };
  const doc = checkAnswerDocument(
    { coverage: "complete", blocks: [reference, reference] },
    packets,
  );
  assert.equal(doc.blocks.length, 1);
  assert.deepEqual(doc.blocks[0].rows[0].cells, table.rows[0]);
  assert.throws(() =>
    checkAnswerDocument(
      { coverage: "complete", blocks: Array(5).fill(reference) },
      packets,
    ),
  );
});

void test("table narration cannot repeat a numeric cell as a new claim", () => {
  const packets = evidencePackets(
    [
      {
        markdown: "Recorded events: 42 in 2025.",
        tables: [{ headers: ["Country", "Events"], rows: [["A", "42"]] }],
        sources: [{ url: source.source_url, period: "2025", version: "v" }],
      },
    ],
    [],
  );
  const table = {
    kind: "data-table",
    headers: [],
    rows: [{ cells: ["1"], evidence: [1] }],
  };
  const prose = (text: string) => ({
    kind: "paragraph",
    headers: [],
    rows: [{ cells: [text], evidence: [1] }],
  });
  assert.throws(
    () =>
      checkAnswerDocument(
        { coverage: "complete", blocks: [table, prose("42 people arrived.")] },
        packets,
      ),
    /ANSWER_TABLE_REPEAT/,
  );
  assert.doesNotThrow(() =>
    checkAnswerDocument(
      {
        coverage: "complete",
        blocks: [table, prose("The table describes recorded events in 2025.")],
      },
      packets,
    ),
  );
});
