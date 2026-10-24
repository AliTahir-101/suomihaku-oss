import test from "node:test";
import assert from "node:assert/strict";
import {
  evidencePackets,
  narrationEvidence,
  checkAnswerDocument,
  renderAnswerDocument,
} from "../../src/lib/brain/evidence-answer";
void test("narration sees ordered labels but complete immutable numeric evidence remains for checking", () => {
  const data = {
    markdown:
      "Year 2025. Coverage: 111/308.\n| Place | Count |\n| --- | --- |\n| A | 43 |\n| B | 51 |\n[1](#source-1)",
    tables: [
      {
        caption: "Coverage: 111/308.",
        headers: ["Place", "Count"],
        rows: [
          ["A", "43"],
          ["B", "51"],
        ],
      },
    ],
    sources: [
      {
        url: "https://en.ilmatieteenlaitos.fi/open-data",
        period: "2025",
        version: "fixture",
      },
    ],
  };
  const evidence = evidencePackets([data], []),
    before = structuredClone(evidence);
  const projected = narrationEvidence(evidence);
  const table = projected[0].tables?.[0];
  assert.ok(table && "orderedLabels" in table);
  assert.deepEqual(table.orderedLabels, [["A"], ["B"]]);
  assert.ok(!JSON.stringify(projected).includes("43"));
  assert.ok(projected[0].text.includes("2025"));
  assert.deepEqual(evidence, before);
  assert.ok(!JSON.stringify(projected).includes("111"));
  const doc = checkAnswerDocument(
    {
      coverage: "partial",
      blocks: [
        {
          kind: "data-table",
          headers: [],
          rows: [{ cells: ["1"], evidence: [1] }],
        },
      ],
    },
    evidence,
  );
  const rendered = renderAnswerDocument(doc, evidence, "en");
  assert.ok(rendered.markdown.includes("Coverage: **111**/**308**."));
  assert.ok(rendered.markdown.includes("[1](#source-1)"));
});

void test("ranking narration receives the computed leaders, not a second list to reinterpret", () => {
  const e = {
    id: 1,
    kind: "database" as const,
    text: "Ordered lowest first. Leader: A.",
    sources: [],
    tables: [
      {
        headers: ["Place", "Count"],
        rows: [
          ["A", "1"],
          ["B", "2"],
        ],
        leadingLabels: ["A"],
      },
    ],
  };
  const projected = narrationEvidence([e]);
  const table = projected[0].tables?.[0];
  assert.ok(table && "leadingLabels" in table);
  assert.deepEqual(table.leadingLabels, ["A"]);
  assert.ok(!JSON.stringify(projected).includes('"B"'));
  assert.equal(e.tables[0].rows.length, 2);
});

void test("bullet-form table values are hidden without changing checked evidence", () => {
 const evidence = [{id:1,kind:"database" as const,text:"Year 2024.\n- Rate: **73 %**\n- Other rate: **10.4 %**\nCoverage caveat stays.",sources:[],tables:[{headers:["Place","Rate"],rows:[["A","73 %"],["B","10.4 %"]]}]}];
 const original=structuredClone(evidence), projected=narrationEvidence(evidence);
 assert.ok(!projected[0].text.includes("73 %"));
 assert.ok(!projected[0].text.includes("10.4 %"));
 assert.ok(projected[0].text.includes("2024"));
 assert.ok(projected[0].text.includes("Coverage caveat stays."));
 assert.deepEqual(evidence,original);
 assert.throws(()=>checkAnswerDocument({coverage:"complete",blocks:[{kind:"paragraph",headers:[],rows:[{cells:["The rate is 73 %."],evidence:[1]}]},{kind:"data-table",headers:[],rows:[{cells:["1"],evidence:[1]}]}]},evidence),/ANSWER_TABLE_REPEAT/);
});

void test("unit formatting and Markdown cannot leak numeric cells into writer projection", () => {
 const original=[{id:1,kind:"database" as const,text:"Period 2024. Rate **18,33** €/m²/month. Count **1 234**.",sources:[{url:"https://stat.fi",period:"2024",version:"fixture"}],tables:[{headers:["Measure","Value"],rows:[["Rent","18,33 €/m²/month"],["Count","1 234"]]}]}];
 const projected=narrationEvidence(original);
 assert.ok(!projected[0].text.includes("18,33"));assert.ok(!projected[0].text.includes("1 234"));assert.ok(projected[0].text.includes("2024"));assert.ok(original[0].text.includes("18,33"));
});
