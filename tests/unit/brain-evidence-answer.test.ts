import test from "node:test";
import assert from "node:assert/strict";
import {
  evidencePackets,
  checkAnswerDocument,
  renderAnswerDocument,
  type AnswerDocument,
} from "../../src/lib/brain/evidence-answer";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
const db = {
  markdown: "Municipality A: 12000 residents in 2025.",
  sources: [
    {
      url: "https://statfin.stat.fi/example",
      period: "2025",
      version: "fixture",
    },
  ],
};
const web = {
  url: "https://www.infofinland.fi/en/example",
  title: "Fixture",
  quote: "Check the course list and follow the provider's instructions.",
  retrievedAt: "2026-10-18",
  sourceUpdatedAt: null,
};
const packets = evidencePackets([db], [web]);
const doc: AnswerDocument = {
  coverage: "complete",
  blocks: [
    {
      kind: "table",
      headers: ["Municipality", "Residents"],
      rows: [{ cells: ["A — 2025", "12000"], evidence: [1] }],
    },
    {
      kind: "steps",
      headers: [],
      rows: [
        { cells: ["Check the course list."], evidence: [2] },
        { cells: ["Follow the provider's instructions."], evidence: [2] },
      ],
    },
  ],
};
void test("one source-checked answer renders real tables and numbered steps in four languages", () => {
  for (const language of ["en", "fi", "sv", "ru"] as const) {
    const result = renderAnswerDocument(
      checkAnswerDocument(doc, packets),
      packets,
      language,
    );
    const html = renderToStaticMarkup(
      createElement(Markdown, {
        remarkPlugins: [remarkGfm],
        skipHtml: true,
        children: result.markdown,
      }),
    );
    assert.match(html, /<table>/);
    assert.match(html, /<thead>/);
    assert.match(html, /<ol>/);
    assert.match(html, /12000/);
    assert.equal(result.sources.length, 2);
    assert.equal(result.sources[0].period, "2025");
  }
});
void test("unsupported numbers, citations and unsafe formatting are rejected", () => {
  for (const edit of [
    (d: AnswerDocument) => (d.blocks[0].rows[0].cells[1] = "99999"),
    (d: AnswerDocument) => (d.blocks[0].rows[0].evidence = [99]),
    (d: AnswerDocument) =>
      (d.blocks[0].rows[0].cells[0] = "<script>alert(1)</script>"),
    (d: AnswerDocument) =>
      (d.blocks[0].rows[0].cells[0] = "https://evil.example"),
    (d: AnswerDocument) => d.blocks[0].rows[0].cells.pop(),
  ]) {
    const d = structuredClone(doc);
    edit(d);
    assert.throws(() => checkAnswerDocument(d, packets));
  }
});
void test("stale, quote-only, link-only and untrusted database sources never enter the writer", () => {
  const result = evidencePackets(
    [
      {
        ...db,
        sources: [{ url: "https://evil.example", period: "", version: "" }],
      },
    ],
    [
      { ...web, savedState: "stale" },
      { ...web, url: "https://poliisi.fi/en/identity-card" },
      { ...web, url: "https://yle.fi/a/74-123" },
    ],
  );
  assert.deepEqual(result, []);
});

void test("source URLs and retrieval dates cannot justify invented factual numbers", () => {
  const e = evidencePackets(
    [],
    [
      {
        ...web,
        url: "https://www.infofinland.fi/en/page-99",
        retrievedAt: "2026-10-18",
      },
    ],
  );
  for (const value of ["99", "2026"]) {
    assert.throws(() =>
      checkAnswerDocument(
        {
          coverage: "complete",
          blocks: [
            {
              kind: "paragraph",
              headers: [],
              rows: [{ cells: [value], evidence: [1] }],
            },
          ],
        },
        e,
      ),
    );
  }
});

void test("directory evidence retains non-exhaustive service-record scope", () => {
 const packets = evidencePackets([{ ...db, directoryCoverage: "non-exhaustive-service-records" }], []);
 assert.match(packets[0].text, /not a physical-facility inventory/);
});

void test("consecutive community paragraphs share a label, but official text resets it", () => {
  const community = { ...packets[0], kind: "context" as const };
  const official = { ...packets[0], id: 2, kind: "official" as const };
  const document: AnswerDocument = {
    coverage: "partial",
    blocks: [{ kind: "paragraph", headers: [], rows: [1, 1, 2, 1].map(id => ({cells: ["Supported explanation."], evidence: [id]})) }],
  };
  for (const language of ["en", "fi", "sv", "ru"] as const) {
    const result = renderAnswerDocument(document, [community, official], language);
    const first = renderAnswerDocument({ ...document, blocks: [{...document.blocks[0], rows: [document.blocks[0].rows[0]]}] }, [community], language);
    const label = first.markdown.split("Supported")[0];
    assert.equal(result.markdown.split(label).length - 1, 2);
    assert.equal((result.markdown.match(/Supported explanation/g) ?? []).length, 4);
  }
});

void test("redundant model emphasis does not render as literal asterisks", () => {
  const d = structuredClone(doc);
  d.blocks[0].rows[0].cells[1] = "**12000**";
  const result = renderAnswerDocument(checkAnswerDocument(d, packets), packets, "en");
  assert.ok(!result.markdown.includes("\\*"));
  assert.match(result.markdown, /\*\*12000\*\*/);
});
void test("partial answers omit the generic preface but retain specific gaps and source links in every language", () => {
  const partial: AnswerDocument = {coverage:'partial',blocks:[{kind:'paragraph',headers:[],rows:[{cells:['Classification unknown.'],evidence:[1]}]}]};
  for(const language of ['en','fi','sv','ru'] as const){
    const result=renderAnswerDocument(partial,packets,language);
    assert.ok(result.markdown.startsWith('Classification unknown.'));
    assert.ok(result.markdown.includes('[1](#source-1)'));
    assert.equal(result.sources[0].url,db.sources[0].url);
    assert.equal(partial.coverage,'partial');
  }
});

void test("older snapshots enter narration with provenance, without source dates becoming facts", () => {
  const older = {...web, retrievedAt: "2025-01-03", savedState: "snapshot" as const};
  const result = evidencePackets([], [older]);
  assert.equal(result.length, 1);
  assert.deepEqual(result[0].snapshot, {retrievedAt: "2025-01-03"});
  assert.equal(result[0].sources[0].retrievedAt, "2025-01-03");
  assert.equal(result[0].text, web.quote);
});

void test("written time quantities normalize without authorizing changed numbers or compound fragments",async()=>{
 const {writtenTimeQuantities}=await import('../../src/lib/brain/quantity-numbers');
 const samples=['within three months','kolmen kuukauden kuluessa','inom tre månader','в течение трёх месяцев'];
 for(const text of samples){
  assert.deepEqual(writtenTimeQuantities(text),['3']);
  const support=evidencePackets([],[{...web,quote:text}]);
  const draft=(value:string)=>({coverage:'partial',blocks:[{kind:'paragraph',headers:[],rows:[{cells:[value],evidence:[1]}]}]});
  assert.doesNotThrow(()=>checkAnswerDocument(draft('3'),support));
  assert.throws(()=>checkAnswerDocument(draft('4'),support),/ANSWER_NUMBER/);
  assert.throws(()=>checkAnswerDocument(draft('four months'),support),/ANSWER_NUMBER/);
 }
 for(const text of ['twenty-three months','-three months','twenty three months','one hundred and three months','point three months','minus three months','hundra tre månader','сто и три месяца'])assert.deepEqual(writtenTimeQuantities(text),[]);
});

void test("renderer-owned step ordinals do not become factual numbers, while actual quantities stay checked",()=>{
 const e=evidencePackets([],[web]);
 const d=(text:string):AnswerDocument=>({coverage:"complete",blocks:[{kind:"steps",headers:[],rows:[{cells:[text],evidence:[1]}]}]});
 const checked=checkAnswerDocument(d("1. Follow the provider's instructions."),e);
 assert.equal(checked.blocks[0].rows[0].cells[0],"Follow the provider's instructions.");
 for(const text of ["2. Follow the instructions.","1.5 euros are required.","1. Pay 500 euros.","1 year is required."])
   assert.throws(()=>checkAnswerDocument(d(text),e),/ANSWER_NUMBER/);
 assert.throws(()=>checkAnswerDocument({coverage:"complete",blocks:[{kind:"paragraph",headers:[],rows:[{cells:["1. Follow instructions."],evidence:[1]}]}]},e),/ANSWER_NUMBER/);
});
