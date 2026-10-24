import test from "node:test";
import assert from "node:assert/strict";
import { writeEvidenceAnswer } from "../../src/lib/brain/evidence-writer";
const data = {
  markdown:
    "Published comparison for 2025.\n\n| Place | Count |\n| --- | --- |\n| A | 43 |\n\n[1](#source-1)",
  tables: [{ headers: ["Place", "Count"], rows: [["A", "43"]] }],
  sources: [
    {
      url: "https://en.ilmatieteenlaitos.fi/open-data",
      period: "2025",
      version: "fixture",
    },
  ],
};
void test("failed database narration preserves independently checked tables and sources", async () => {
  for (const language of ["en", "fi", "sv", "ru"] as const) {
    const result = await writeEvidenceAnswer(
      [data],
      [],
      [{ role: "user", content: "Compare places" }],
      language,
      AbortSignal.timeout(1000),
      true,
      async () => {
        throw Error("LOCAL_MODEL_FAILURE");
      },
    );
    assert.ok(result.markdown.includes(data.markdown));
    assert.deepEqual(result.tables, data.tables);
    assert.deepEqual(result.sources, data.sources);
  }
});
void test("bounded narration repair receives the rejected draft and cannot publish invented figures", async () => {
  const bad = {
    coverage: "complete",
    blocks: [
      {
        kind: "paragraph",
        headers: [],
        rows: [{ cells: ["There are 9999 observations."], evidence: [1] }],
      },
    ],
  };
  let calls = 0;
  let feedback: { draft?: unknown; reason?: unknown } | undefined;
  const result = await writeEvidenceAnswer(
    [data],
    [],
    [{ role: "user", content: "Compare places" }],
    "en",
    AbortSignal.timeout(1000),
    true,
    async (_system, messages) => {
      if (calls++ === 1) {
        const input = JSON.parse(messages[0].content);
        feedback = input.feedback;
      }
      return bad;
    },
  );
  assert.equal(calls, 2);
  assert.deepEqual(feedback?.draft, bad);
  assert.ok(feedback?.reason);
  assert.ok(!result.markdown.includes("9999"));
  assert.ok(result.markdown.includes("43"));
});

void test("statistical narration does not inherit facility-specific availability instructions", async () => {
  for (const directoryCoverage of [
    undefined,
    "non-exhaustive-service-records",
  ] as const) {
    let prompt = "";
    await writeEvidenceAnswer(
      [{ ...data, ...(directoryCoverage ? { directoryCoverage } : {}) }],
      [],
      [{ role: "user", content: "Compare places" }],
      "en",
      AbortSignal.timeout(1000),
      true,
      async (system) => {
        prompt = system;
        throw Error("STOP_AFTER_PROMPT_CHECK");
      },
    );
    assert.ok(prompt);
    assert.equal(
      prompt.includes("clinically suitable"),
      Boolean(directoryCoverage),
    );
  }
});

void test("a combined answer cannot silently omit a requested database result", async () => {
  const second = {
    ...data,
    markdown: data.markdown.replaceAll("43", "17"),
    tables: [{ headers: ["Place", "Count"], rows: [["B", "17"]] }],
    sources: [
      {
        ...data.sources[0],
        url: "https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/",
      },
    ],
  };
  let calls = 0;
  const result = await writeEvidenceAnswer(
    [data, second],
    [],
    [{ role: "user", content: "Compare both measures" }],
    "en",
    AbortSignal.timeout(1000),
    true,
    async () => {
      calls++;
      return {
        coverage: "complete",
        blocks: [
          {
            kind: "data-table",
            headers: [],
            rows: [{ cells: ["1"], evidence: [1] }],
          },
        ],
      };
    },
    undefined,
    [{ need: "both", status: "evidence" }],
  );
  assert.equal(calls, 2);
  assert.equal(result.sources.length, 2);
  assert.ok(result.markdown.includes("43"));
  assert.ok(result.markdown.includes("17"));
  assert.ok(result.markdown.includes("could not reliably combine"));
});
