import test from "node:test";
import assert from "node:assert/strict";
import { checkedSearchTool } from "../../src/lib/brain/agent-pilot-runtime";
import { selectPreparedCriterionEvidence } from "../../src/lib/brain/prepared-source-selection";
import { preparedCriterionTask } from "../../src/lib/brain/prepared-criterion-task";
import { preparedSourceContext } from "../../src/lib/brain/prepared-source-context";
import { checkedModelOutput } from "../../src/lib/brain/model-provider";
import { writeEvidenceAnswer } from "../../src/lib/brain/evidence-writer";
import type { GenerationCandidate } from "../../src/lib/brain/generation-reader";

void test("actual Agent service JSON boundary keeps request-local authority until the final checked result", async () => {
  const question = "How does my spouse apply to join me?",
    task = preparedCriterionTask({
      needIndex: 1,
      query: question,
      finnishQuery: "Puolison hakemus",
    }),
    signal = AbortSignal.timeout(5000);
  let calls = 0,
    appCalls = 0;
  const source: GenerationCandidate = {
    url: "https://migri.fi/en/fixture",
    title: "Synthetic public procedure",
    pageContext: "Conditional application route",
    sourceId: "fixture",
    kind: "webChunks",
    language: "en",
    fingerprint: "fixture",
    retrievedAt: "2026-10-20T00:00:00Z",
    passages: [
      "If the stated conditions hold, your spouse submits the application.",
    ],
  };
  const web = await selectPreparedCriterionEvidence(
    [source],
    preparedSourceContext([{ role: "user", content: question }], question),
    [question],
    signal,
    {
      embed: async () => {
        throw Error("NO_NETWORK");
      },
      generate: async (_system, _messages, schema) =>
        checkedModelOutput(
          schema,
          ++calls === 1
            ? {
                ids: [0],
                intent: "procedure",
                facets: 4,
                personalEligibility: false,
                requestedActors: [
                  {
                    audience: "individual",
                    role: "applicant",
                    questionIndex: 0,
                    requestQuote: "my spouse",
                  },
                ],
              }
            : {
                taskId: "c1",
                requestedTask: "procedure",
                sources: [
                  {
                    i: 0,
                    a: 0,
                    r: -1,
                    s: 1,
                    k: 0,
                    p: 1,
                    u: 0,
                    c: 0,
                    m: 1,
                    t: 1,
                    f: 4,
                  },
                ],
              },
        ),
    },
    task,
  );
  const service = {
    fetch: async (request: Request) => {
      appCalls++;
      assert.equal(new URL(request.url).pathname, "/api/search");
      const input = (await request.json()) as {
        messages: { role: "user"; content: string }[];
      };
      assert.equal(input.messages[0].content, question);
      const answer = await writeEvidenceAnswer(
        [],
        web,
        input.messages,
        "en",
        signal,
        true,
        async (system, _messages, schema) =>
          checkedModelOutput(
            schema,
            system.startsWith("Validate")
              ? {
                  result: {
                    valid: true,
                    issues: [],
                    reason: "Synthetic semantic fixture",
                    grounded: true,
                    relevant: true,
                    natural: true,
                    coverageAccurate: true,
                    rolesPreserved: true,
                    conditionsPreserved: true,
                  },
                }
              : {
                  coverage: "partial",
                  blocks: [
                    {
                      kind: "steps",
                      headers: [],
                      rows: [
                        {
                          cells: [source.passages[0]],
                          evidence: [1],
                          claimMode: "public",
                          claimRefs: ["1:0"],
                        },
                      ],
                    },
                  ],
                },
          ),
      );
      return new Response(
        `data: ${JSON.stringify({ type: "result", ...answer })}\n\n`,
        { headers: { "Content-Type": "text/event-stream" } },
      );
    },
  };
  const search = checkedSearchTool(
      service as never,
      "offline-fixture-cookie",
      "https://suomihaku.fi",
      () => {},
    ),
    execute = search.execute! as (
      input: unknown,
      options: unknown,
    ) => Promise<unknown>,
    result = await execute(
      { messages: [{ role: "user", content: question }], language: "en" },
      { toolCallId: "offline", messages: [], abortSignal: signal },
    ),
    wire = JSON.parse(JSON.stringify(result));
  assert.equal(appCalls, 1);
  assert.equal(wire.type, "result");
  assert.ok(wire.sources.length);
  assert.ok(!JSON.stringify(wire).includes("guidanceContract"));
  assert.ok(!JSON.stringify(wire).includes("claimRefs"));
});
