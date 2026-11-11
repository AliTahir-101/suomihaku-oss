import test from "node:test";
import assert from "node:assert/strict";
import { modelCallBudget } from "../../src/lib/brain/model-call-budget";
import stored from "../fixtures/brain-stored-spouse-procedure.json";
import summary from "../fixtures/brain-stored-spouse-summary.json";
import { checkedPreparedActorSelection } from "../../src/lib/brain/prepared-actor-context";
import { preparedCriterionTask } from "../../src/lib/brain/prepared-criterion-task";
import {
  preparedGuidanceDecision as checkDecision,
  preparedGuidanceScopeSchema,
} from "../../src/lib/brain/prepared-guidance-scope";
import { guidanceWire } from "../fixtures/brain-guidance-wire";
import { preparedSourceContext } from "../../src/lib/brain/prepared-source-context";
import { selectPreparedCriterionEvidence } from "../../src/lib/brain/prepared-source-selection";
import {
  evidencePackets,
  answerRequirements,
  checkAnswerDocument,
  narrationEvidence,
  rowEvidenceSupport,
} from "../../src/lib/brain/evidence-answer";
import { executeCriteria } from "../../src/lib/brain/criteria-executor";
import { writeEvidenceAnswer } from "../../src/lib/brain/evidence-writer";
import {
  checkedModelOutput as checkedOutput,
  chatRequest,
  serializedChatBody,
} from "../../src/lib/brain/model-provider";
import {
  shareEvidenceText,
  restoreEvidenceText,
} from "../../src/lib/brain/evidence-request-packing";
import { semanticCatalogueVersion } from "../../src/lib/brain/semantic-catalogue";
import { rankPreparedCandidates } from "../../src/lib/brain/prepared-session";
import type { GenerationCandidate } from "../../src/lib/brain/generation-reader";
import type { Criterion } from "../../src/lib/brain/criteria-plan";
import {
  recordScope,
  recordVerification,
  checkedEvidenceDiagnostic,
} from "../../src/lib/brain/answer-evidence-diagnostics";

const question =
    "how to bring my spuse to finland as a work permit person in finland",
  task = preparedCriterionTask({
    needIndex: 1,
    query: "Spouse application and sponsor actions",
    finnishQuery: "Puolison hakemus ja perheenkokoaja",
  });
const preparedGuidanceDecision = (
  raw: unknown,
  ...args: Parameters<typeof checkDecision> extends [unknown, ...infer Rest]
    ? Rest
    : never
) => checkDecision(guidanceWire(raw), ...args);
const checkedModelOutput = (schema: object, raw: unknown, provider?: string) =>
  checkedOutput(schema, guidanceWire(raw), provider);
const selection = (ids = [0], facets = 31, personalEligibility = false) => ({
  ids,
  intent: "procedure",
  facets,
  personalEligibility,
  requestedActors: [
    {
      audience: "individual",
      questionIndex: 0,
      requestQuote: "work permit person",
      role: "sponsor",
    },
    {
      audience: "individual",
      questionIndex: 0,
      requestQuote: "my spuse",
      role: "applicant",
    },
  ],
});
const context = () =>
  checkedPreparedActorSelection(selection(), 1, task, [question]).context;
const row = (id: number, facets = 1) => ({
  id,
  actor: "c1:a1",
  recipient: "c1:a0",
  as: "applicant",
  kind: "substantive",
  applies: "conditional",
  audience: "individual",
  conflict: "none",
  match: true,
  mode: "public",
  facets,
});
const candidate = (
  passages: string[],
  id = "fixture",
): GenerationCandidate => ({
  url: `https://migri.fi/en/${id}`,
  title: "Public application procedure",
  pageContext: "Applicant and sponsor duties",
  passages,
  sourceId: id,
  kind: "webChunks",
  language: "en",
  fingerprint: id,
  retrievedAt: stored.retrievedAt,
});
const sig = () => AbortSignal.timeout(10000),
  noEmbed = async () => {
    throw Error("NO_PROVIDER");
  };
const criterion: Criterion = {
  needIndex: 1,
  need: "Spouse application and sponsor actions",
  concept: "guidance.saved",
  operation: "explain",
  direction: "none",
  areas: [],
  year: "latest",
  detail: "",
  limit: 5,
  timeComparison: "same-period",
  rankBy: "value",
  query: task.query,
  finnishQuery: task.finnishQuery,
};
const passing = {
  valid: true,
  issues: [],
  reason: "Offline semantic fixture only",
  grounded: true,
  relevant: true,
  natural: true,
  coverageAccurate: true,
  rolesPreserved: true,
  conditionsPreserved: true,
};
const draft = (
  claimMode = "public",
  coverage = "partial",
  packet = 1,
  claim = "1:0",
  text = "If you are married or registered partners and your spouse holds the stated permit, the family-ties route may apply.",
) => ({
  coverage,
  blocks: [
    {
      kind: "steps",
      headers: [],
      rows: [
        {
          cells: [text],
          evidence: [packet],
          needs: [1],
          claimMode,
          claimRefs: [claim],
        },
      ],
    },
  ],
});

void test("distinct participants can share audience; exact duplicates and legacy widening remain invalid", () => {
  const c = context();
  assert.deepEqual(
    c.actors.map((a) => [a.id, a.audience, a.role]),
    [
      ["c1:a0", "individual", "sponsor"],
      ["c1:a1", "individual", "applicant"],
    ],
  );
  assert.ok(Object.isFrozen(c.actors));
  const duplicate = selection();
  duplicate.requestedActors[1] = { ...duplicate.requestedActors[0] };
  assert.throws(() =>
    checkedPreparedActorSelection(duplicate, 1, task, [question]),
  );
  const legacy = {
    ids: [0],
    requestedActors: selection().requestedActors.map(({ role: _r, ...a }) => {
      void _r;
      return a;
    }),
  };
  assert.throws(() =>
    checkedPreparedActorSelection(legacy, 1, task, [question]),
  );
});

void test("source-addressed role prevents same-audience identity swaps; negation/direction still reject", () => {
  const c = context(),
    p = candidate([
      "Applicant applies to join their sponsor if the conditions are met.",
    ]);
  const raw = {
    taskId: task.id,
    requestedTask: "procedure",
    sources: [row(0)],
  };
  assert.ok(
    preparedGuidanceDecision(
      checkedModelOutput(preparedGuidanceScopeSchema(1, c), raw),
      p,
      c,
      task,
      [question],
    ).candidate,
  );
  for (const edit of [
    { actor: "c1:a0", recipient: "c1:a1" },
    { conflict: "direction" },
    { match: false },
    { applies: "unestablished" },
    { kind: "navigation" },
    { applies: "conditional", mode: "case" },
  ])
    assert.equal(
      preparedGuidanceDecision(
        { ...raw, sources: [{ ...row(0), ...edit }] },
        p,
        c,
        task,
        [question],
      ).candidate,
      null,
    );
  assert.throws(() =>
    preparedGuidanceDecision(
      { ...raw, sources: [{ ...row(0), mode: ["public"] }] },
      p,
      c,
      task,
      [question],
    ),
  );
  assert.throws(() =>
    preparedGuidanceDecision(
      { ...raw, requestedTask: "conditions" },
      p,
      c,
      task,
      [question],
    ),
  );
});

void test("parent/child and employer/employee use the same role/recipient contract without topic rules", () => {
  for (const [q, roles, audiences] of [
    [
      "I am the parent. How does my child apply?",
      ["parent", "child"],
      ["individual", "individual"],
    ],
    [
      "I am the employer. How does my employee apply?",
      ["employer", "employee"],
      ["employer", "individual"],
    ],
  ] as const) {
    const quotes = roles.map((r) =>
        q.includes("my " + r) ? "my " + r : "the " + r,
      ),
      c = checkedPreparedActorSelection(
        {
          ids: [0],
          intent: "procedure",
          facets: 4,
          personalEligibility: false,
          requestedActors: roles.map((role, i) => ({
            role,
            audience: audiences[i],
            questionIndex: 0,
            requestQuote: quotes[i],
          })),
        },
        1,
        task,
        [q],
      ).context,
      p = candidate([
        "Synthetic recipient applies if the stated conditions hold.",
      ]);
    const good = { ...row(0, 4), as: roles[1] };
    assert.ok(
      preparedGuidanceDecision(
        { taskId: task.id, requestedTask: "procedure", sources: [good] },
        p,
        c,
        task,
        [q],
      ).candidate,
    );
    assert.equal(
      preparedGuidanceDecision(
        {
          taskId: task.id,
          requestedTask: "procedure",
          sources: [{ ...good, actor: "c1:a0", recipient: "c1:a1" }],
        },
        p,
        c,
        task,
        [q],
      ).candidate,
      null,
    );
  }
});

void test("newest original context is immutable; source cannot redefine participants or eligibility", () => {
  const c = context(),
    p = candidate(["Synthetic public route."]),
    raw = { taskId: task.id, requestedTask: "procedure", sources: [row(0)] };
  assert.throws(() =>
    preparedGuidanceDecision(raw, p, c, task, [
      "Do not discuss my spouse. Explain my employer's duties instead.",
    ]),
  );
  assert.throws(() =>
    preparedGuidanceDecision({ ...raw, requestedActors: [] }, p, c, task, [
      question,
    ]),
  );
  assert.throws(() =>
    preparedGuidanceDecision(
      { ...raw, sources: [{ ...row(0), actor: "c2:a1" }] },
      p,
      c,
      task,
      [question],
    ),
  );
});

async function selectedStored(complement = "accepted") {
  const thin = {
      ...candidate(
        summary.passages.map((p) => p.text),
        "thin-summary",
      ),
      kind: "ptvChunks" as const,
      url: summary.url,
      title: summary.title,
      retrievedAt: summary.retrievedAt,
    },
    full = {
      ...candidate(
        stored.passages.map((p) => p.text),
        "spouse-in-finland-with-a-residence-permit",
      ),
      url: stored.url,
    };
  let calls = 0;
  const bodies: string[] = [],
    web = await selectPreparedCriterionEvidence(
      [thin, full],
      preparedSourceContext([{ role: "user", content: question }], task.query),
      [task.query],
      sig(),
      {
        embed: noEmbed,
        generate: async (system, messages, schema) => {
          calls++;
          const req = chatRequest(
            {
              BRAIN_CHAT_PROVIDER: "openai",
              BRAIN_OPENAI_ENABLED: "true",
              OPENAI_API_KEY: "fake-offline",
            },
            [{ role: "system", content: system }, ...messages],
            schema,
          );
          bodies.push(req.body);
          assert.ok(Buffer.byteLength(req.body) <= 32768);
          assert.equal(JSON.parse(req.body).max_completion_tokens, 1024);
          if (calls === 1) return checkedModelOutput(schema, selection([0, 1]));
          if (calls === 2)
            return checkedModelOutput(schema, {
              taskId: task.id,
              requestedTask: "procedure",
              sources: [
                { ...row(0, 0), kind: "background", match: false },
                row(1, 1 | 16),
              ],
            });
          if (complement === "throw") throw Error("TURN_CALL_LIMIT");
          if (complement === "invalid") return { invalid: true };
          return checkedModelOutput(schema, {
            taskId: task.id,
            requestedTask: "procedure",
            sources: stored.passages.map((_, id) => ({
              ...row(id, id === 5 ? 1 | 4 | 16 : id === 2 || id === 4 ? 8 : 0),
              kind:
                [2, 4, 5].includes(id) && complement !== "empty"
                  ? "substantive"
                  : "background",
              match: [2, 4, 5].includes(id) && complement !== "empty",
              as: "applicant",
            })),
          });
        },
      },
      task,
    );
  return { web, calls, bodies };
}

void test("actual stored thin+Migri chunks reach executor/writer/verifier with citations and explicit remaining gaps", async () => {
  const selected = await selectedStored(),
    execution = await executeCriteria(
      {
        version: semanticCatalogueVersion,
        goal: "Spouse process",
        criteria: [criterion],
      },
      "en",
      sig(),
      {
        read: async () => {
          throw Error("NO_DATA");
        },
        corpus: async () => selected.web,
      },
    );
  assert.equal(selected.calls, 3);
  assert.equal(execution.web.length, 2);
  const packets = evidencePackets(
      execution.data,
      execution.web,
      execution.bindings,
    ),
    requirements = answerRequirements(execution.bindings, packets);
  assert.equal(requirements[0].unresolvedGuidance, true);
  let checks = 0,
    writes = 0;
  const answer = await writeEvidenceAnswer(
    [],
    execution.web,
    [{ role: "user", content: question }],
    "en",
    sig(),
    true,
    async (system, messages, schema) => {
      const input = JSON.parse(messages[0].content);
      if (system.startsWith("Validate")) {
        checks++;
        assert.ok(input.statements[0].support[0].guidance.claims.length);
        assert.equal(input.statements[0].claimMode, "public");
        assert.equal(input.statements[0].support[0].guidance.actors[1].role, "applicant");
        return checkedModelOutput(schema, { result: passing }, "openai");
      }
      writes++;
      assert.ok(input.evidence[0].guidance);
      return checkedModelOutput(
        schema,
        draft(
          "public",
          "partial",
          2,
          "2:2",
          "If you are married or registered partners and hold a Finnish residence permit, your spouse submits the first application from abroad.",
        ),
      );
    },
    undefined,
    execution.outcomes,
    undefined,
    undefined,
    execution.bindings,
  );
  assert.equal(checks, 1);
  assert.equal(writes, 1);
  assert.match(answer.markdown, /from abroad/);
  assert.ok(answer.sources.some((s) => s.url.includes("migri.fi")));
  assert.throws(
    () =>
      checkAnswerDocument(draft("public", "complete"), packets, requirements),
    /GUIDANCE_COVERAGE/,
  );
  assert.throws(
    () => checkAnswerDocument(draft("case"), packets, requirements),
    /CLAIM_SUPPORT/,
  );
  assert.equal(answer.markdown.includes("21"), false);
  assert.equal(answer.markdown.includes("Enter Finland"), false);
});

void test("failed/malformed/empty complement preserves checked route plus uncovered facet metadata with exact3call cap", async () => {
  for (const mode of ["throw", "invalid", "empty"]) {
    const x = await selectedStored(mode);
    assert.equal(x.calls, 3);
    assert.equal(x.web.length, 1);
    const packets = evidencePackets([], x.web, [
        {
          needIndex: 1,
          need: criterion.need,
          status: "evidence",
          data: [],
          web: [0],
        },
      ]),
      r = answerRequirements(
        [
          {
            needIndex: 1,
            need: criterion.need,
            status: "evidence",
            data: [],
            web: [0],
          },
        ],
        packets,
      );
    assert.equal(r[0].unresolvedGuidance, true);
    assert.throws(
      () => checkAnswerDocument(draft("public", "complete"), packets, r),
      /GUIDANCE_COVERAGE/,
    );
  }
});

void test("forged/copied claim metadata cannot be rebranded; exact packing preserves detached ownership", async () => {
  const { web } = await selectedStored("throw"),
    packets = evidencePackets([], web),
    narrated = narrationEvidence(packets);
  assert.deepEqual(
    restoreEvidenceText(
      shareEvidenceText([...narrated, { ...narrated[0], id: 2 }]),
    )[1].guidance,
    narrated[0].guidance,
  );
  assert.throws(
    () => evidencePackets([], JSON.parse(JSON.stringify(web))),
    /SOURCE_RANK_INVALID/,
  );
  const changed = [{ ...web[0], passages: ["Different unapproved passage"] }];
  assert.throws(() => evidencePackets([], changed), /SOURCE_RANK_INVALID/);
});

void test("fusion reserves unchanged12slots across two existing kinds, without adding reads", () => {
  const web = Array.from({ length: 12 }, (_, i) =>
      candidate(["Public procedure"], "web" + i),
    ),
    ptv = Array.from({ length: 12 }, (_, i) => ({
      ...candidate(["Summary"], "ptv" + i),
      kind: "ptvChunks" as const,
    })),
    ranked = rankPreparedCandidates([ptv, ptv, ptv, web]);
  assert.equal(ranked.length, 12);
  assert.equal(ranked.filter((c) => c.kind === "webChunks").length, 6);
  assert.equal(ranked.filter((c) => c.kind === "ptvChunks").length, 6);
});

void test("mint binds URL/date/ordered exact bytes; accessors, inherited fields and sparse arrays never acquire authority", async () => {
  const { web } = await selectedStored("throw");
  let getters = 0;
  for (const edit of [
    { url: "https://www.kela.fi/different-authority" },
    { retrievedAt: "2026-11-01T00:00:00Z" },
    { guidance: { ...web[0].guidance, actors: [] } },
  ])
    assert.throws(
      () => evidencePackets([], [{ ...web[0], ...edit }] as unknown as Parameters<typeof evidencePackets>[1]),
      /SOURCE_RANK_INVALID/,
    );
  const poisoned = { ...web[0] };
  Object.defineProperty(poisoned, "guidance", {
    enumerable: true,
    get() {
      getters++;
      throw Error("PRIVATE");
    },
  });
  assert.throws(() => evidencePackets([], [poisoned]), /HANDOFF/);
  const inherited = Object.assign(
    Object.create({
      guidance: web[0].guidance,
      guidanceContract: web[0].guidanceContract,
    }),
    web[0],
  );
  delete inherited.guidance;
  delete inherited.guidanceContract;
  assert.throws(() => evidencePackets([], [inherited]), /HANDOFF/);
  const c = context(),
    p = candidate(["If conditions hold, applicant applies."]),
    raw = { taskId: task.id, requestedTask: "procedure", sources: [row(0)] };
  const accessor = [row(0)];
  Object.defineProperty(accessor, "0", {
    enumerable: true,
    get() {
      getters++;
      throw Error("PRIVATE");
    },
  });
  for (const sources of [
    accessor,
    Array(1),
    Object.assign([row(0)], { private: "SECRET" }),
  ])
    assert.throws(() =>
      preparedGuidanceDecision({ ...raw, sources }, p, c, task, [question]),
    );
  assert.equal(getters, 0);
});

void test("server expected guidance survives missing row tags and exact cache reuse cannot authorize foreign tasks", async () => {
  const { web } = await selectedStored("throw"),
    corpusContract = () => "prepared-guidance-v1" as const;
  const lost = web.map(({ guidance: _g, guidanceContract: _c, ...w }) => {
    void _g;
    void _c;
    return w;
  });
  const denied = await executeCriteria(
    {
      version: semanticCatalogueVersion,
      goal: "Lost mint",
      criteria: [criterion],
    },
    "en",
    sig(),
    {
      read: async () => {
        throw Error("NO_DATA");
      },
      corpus: async () => lost,
      corpusContract,
    },
  );
  assert.equal(denied.outcomes[0].status, "failed");
  assert.equal(denied.web.length, 0);
  const cached = await executeCriteria(
    {
      version: semanticCatalogueVersion,
      goal: "Exact cache reuse",
      criteria: [criterion, { ...criterion, needIndex: 2 }],
    },
    "en",
    sig(),
    {
      read: async () => {
        throw Error("NO_DATA");
      },
      corpus: async () => web,
      corpusContract,
    },
  );
  const one = evidencePackets([], cached.web, cached.bindings),
    two = evidencePackets([], cached.web, cached.bindings);
  assert.deepEqual(one, two);
  assert.deepEqual(one[0].needs, [1, 2]);
  const stripped = web.map(({ guidance: _g, guidanceContract: _c, ...w }) => {
    void _g;
    void _c;
    return w;
  });
  assert.throws(
    () => evidencePackets([], stripped, cached.bindings),
    /HANDOFF/,
  );
  assert.throws(
    () =>
      evidencePackets([], web, [
        { ...cached.bindings[1], needIndex: 1 },
        { ...cached.bindings[0], needIndex: 2 },
      ]),
    /HANDOFF/,
  );
});

void test("new-mode supported negative facts preserve Kela meaning and can complete without a complementary call", async () => {
  const q = "Is my Kela card an official identity document?",
    t = preparedCriterionTask({
      ...criterion,
      query: "Kela identity document",
      finnishQuery: "Kela kortti henkilöllisyystodistus",
    }),
    text = "The Kela card is not an official identity document.",
    p = {
      ...candidate([text], "identity"),
      url: "https://www.kela.fi/fixture",
    };
  let calls = 0;
  const web = await selectPreparedCriterionEvidence(
    [p, candidate(["Unrelated employer procedure."])],
    preparedSourceContext([{ role: "user", content: q }], t.query),
    [t.query],
    sig(),
    {
      embed: noEmbed,
      generate: async (system, _messages, schema) => {
        calls++;
        assert.match(system, /negative facts/);
        return checkedModelOutput(
          schema,
          calls === 1
            ? {
                ids: [0, 1],
                intent: "fact",
                facets: 32,
                personalEligibility: false,
                requestedActors: [
                  {
                    audience: "individual",
                    role: "self",
                    questionIndex: 0,
                    requestQuote: "my Kela card",
                  },
                ],
              }
            : {
                taskId: t.id,
                requestedTask: "fact",
                sources: [
                  {
                    ...row(0, 32),
                    actor: "c1:a0",
                    recipient: "none",
                    as: "self",
                    applies: "direct",
                    mode: "case",
                  },
                ],
              },
        );
      },
    },
    t,
  );
  assert.equal(calls, 2);
  const bindings = [
      {
        needIndex: 1,
        need: q,
        status: "evidence" as const,
        data: [],
        web: [0],
        guidanceContract: "prepared-guidance-v1" as const,
      },
    ],
    packets = evidencePackets([], web, bindings),
    requirements = answerRequirements(bindings, packets);
  assert.equal(requirements[0].unresolvedGuidance, false);
  assert.ok(
    checkAnswerDocument(
      draft("case", "complete", 1, "1:0", text),
      packets,
      requirements,
    ),
  );
});

void test("truthful conditional procedure diagnostics retain closed support and never log quotes or legal prose", () => {
  const c = context(),
    p = candidate([
      "If the conditions hold, the applicant submits the application.",
    ]),
    raw = { taskId: task.id, requestedTask: "procedure", sources: [row(0)] },
    d = preparedGuidanceDecision(raw, p, c, task, [question]),
    events: unknown[] = [];
  recordScope((v) => events.push(v), 1, p, d.diagnosticResult, d.diagnostics);
  const event = events[0] as {
    judgements: {
      applicability: string;
      binding: { support: { mode: string } };
    }[];
  };
  assert.ok(checkedEvidenceDiagnostic(event));
  assert.equal(event.judgements[0].applicability, "conditional-guidance");
  assert.equal(event.judgements[0].binding.support.mode, "public");
  assert.ok(!JSON.stringify(event).includes("applicant submits"));
  assert.ok(!JSON.stringify(event).includes("work permit person"));
  const bad = structuredClone(event);
  bad.judgements[0].binding.support.mode = "case";
  assert.equal(checkedEvidenceDiagnostic(bad), undefined);
});

void test("public labels do not excuse personalised qualification: independent semantic verifier rejects it", async () => {
  const { web } = await selectedStored("throw");
  let checks = 0,
    writes = 0;
  const events: unknown[] = [];
  const answer = await writeEvidenceAnswer(
    [],
    web,
    [{ role: "user", content: question }],
    "en",
    sig(),
    true,
    async (system, messages, schema) => {
      if (system.startsWith("Validate")) {
        checks++;
        assert.match(system, /independently of the row/);
        assert.ok(JSON.parse(messages[0].content).statements[0].support[0].guidance);
        return checkedModelOutput(schema, {
          result: {
            ...passing,
            valid: false,
            conditionsPreserved: false,
            issues: ["Personal qualification is not established"],
            reason: "Source condition is not a user fact",
          },
        });
      }
      writes++;
      return checkedModelOutput(
        schema,
        draft(
          "public",
          "partial",
          1,
          "1:0",
          "You qualify and your spouse will be approved.",
        ),
      );
    },
    undefined,
    undefined,
    undefined,
    (e) => events.push(e),
    [
      {
        needIndex: 1,
        need: criterion.need,
        status: "evidence",
        data: [],
        web: [0],
      },
    ],
  );
  assert.ok(writes >= 1 && writes <= 2);
  assert.equal(checks, writes, JSON.stringify(events));
  assert.ok(!answer.markdown.includes("You qualify"));
  assert.ok(
    events.some(
      (e) =>
        (e as { stage: string; conditionsPreserved?: boolean }).stage ===
          "verification" &&
        (e as { conditionsPreserved: boolean }).conditionsPreserved === false,
    ),
  );
});

void test("new condition rejection remains visible with all older flags true and no private reason text", () => {
  const events: unknown[] = [];
  let getters = 0;
  const verdict = { ...passing, conditionsPreserved: false };
  Object.defineProperty(verdict, "reason", {
    enumerable: true,
    get() {
      getters++;
      throw Error("PRIVATE");
    },
  });
  recordVerification((v) => events.push(v), 1, verdict, false);
  assert.equal(getters, 0);
  assert.equal(events.length, 1);
  const event = events[0] as {
    conditionsPreserved: boolean;
    accepted: boolean;
  };
  assert.equal(event.conditionsPreserved, false);
  assert.equal(event.accepted, false);
  assert.ok(checkedEvidenceDiagnostic(event));
  assert.equal(
    checkedEvidenceDiagnostic({ ...event, accepted: true }),
    undefined,
  );
  assert.ok(!JSON.stringify(event).includes("reason"));
  assert.equal(
    checkedEvidenceDiagnostic({ ...event, conditionsPreserved: [false] }),
    undefined,
  );
});

void test("condition ranges use exact Unicode/newline text and text sharing cannot borrow another packet mode", () => {
  const c = context(),
    passages = [
      "Äiti 😀\nJos ehto täyttyy.",
      "Puoliso\n\nIf the source condition holds.",
    ],
    p = candidate(passages),
    d = preparedGuidanceDecision(
      {
        taskId: task.id,
        requestedTask: "procedure",
        sources: [row(1), { ...row(0), applies: "direct", mode: "case" }],
      },
      p,
      c,
      task,
      [question],
    ),
    w = {
      url: p.url,
      title: p.title,
      passages: d.candidate!.passages,
      quote: passages[0],
      retrievedAt: p.retrievedAt,
      sourceUpdatedAt: null,
      scopeVerified: true as const,
      guidance: d.support,
      guidanceContract: "prepared-guidance-v1" as const,
    },
    packets = evidencePackets([], [w]),
    g = packets[0].guidance!;
  assert.equal(
    packets[0].text.slice(g.claims[1].start, g.claims[1].end),
    passages[1],
  );
  assert.equal(g.claims[1].start, passages[0].length + 2);
  const projected = narrationEvidence(packets),
    a = projected[0],
    other = {
      ...a,
      id: 2,
      needs: [2],
      guidance: {
        ...a.guidance!,
        claims: a.guidance!.claims.map((c) => ({
          ...c,
          mode: "public" as const,
        })),
      },
    },
    restored = restoreEvidenceText(shareEvidenceText([a, other]));
  assert.equal(restored[0].guidance!.claims[0].mode, "case");
  assert.equal(restored[1].guidance!.claims[0].mode, "public");
  assert.deepEqual(restored[1].needs, [2]);
});

void test("maximum six-row named output and two participants have conservative compact-byte ceilings below512", (t) => {
  const raw = {
    taskId: "c4",
    requestedTask: "conditions",
    sources: Array.from({ length: 6 }, (_, i) => ({
      i,
      a: -1,
      r: -1,
      s: 12,
      k: 3,
      p: 4,
      u: 6,
      c: 5,
      m: 1,
      t: 1,
      f: 63,
    })),
  };
  assert.ok(Buffer.byteLength(JSON.stringify(raw)) < 512);
  const escaped = '"\\'.repeat(16),
    max = {
      ids: [14, 15],
      intent: "conditions",
      facets: 63,
      personalEligibility: false,
      requestedActors: [0, 1].map((i) => ({
        audience: "organisation",
        questionIndex: 3,
        requestQuote: escaped,
        role: i ? "representative" : "representative",
      })),
    };
  assert.equal(Buffer.byteLength(escaped), 32);
  assert.ok(Buffer.byteLength(JSON.stringify(max)) < 512);
  t.diagnostic(JSON.stringify({compactScopeMaximumBytes:Buffer.byteLength(JSON.stringify(raw)),compactSelectionMaximumBytes:Buffer.byteLength(JSON.stringify(max)),outputTokens:512,tokenizer:"conservative compact byte-BPE bound; no vocabulary download"}));
  const q = "字".repeat(12),
    bad = {
      ...selection(),
      requestedActors: [
        {
          audience: "individual",
          questionIndex: 0,
          requestQuote: q,
          role: "self",
        },
      ],
    };
  assert.throws(() => checkedPreparedActorSelection(bad, 1, task, [q]));
  const c = context(),
    schema = preparedGuidanceScopeSchema(6, c);
  assert.equal(schema.properties.sources.items.additionalProperties, false);
  for (const edit of [
    { a: 2 },
    { r: 2 },
    { s: 13 },
    { m: 2 },
    { t: 2 },
    { f: 64 },
    { x: 1 },
  ])
    assert.throws(() =>
      preparedGuidanceDecision(
        {
          ...raw,
          taskId: task.id,
          requestedTask: "procedure",
          sources: raw.sources.map((r, i) => (i === 0 ? { ...r, ...edit } : r)),
        },
        candidate(Array(6).fill("Public condition.")),
        c,
        task,
        [question],
      ),
    );
});

void test("newest negation vetoes an older role and missing personal-eligibility facts cannot become complete", () => {
  const questions = [
      "I am the employer. Explain my employee duties.",
      "I am not the employer now; I am the employee. Explain my application.",
    ],
    c = checkedPreparedActorSelection(
      {
        ids: [0],
        intent: "procedure",
        facets: 4,
        personalEligibility: false,
        requestedActors: [
          {
            audience: "employer",
            questionIndex: 0,
            requestQuote: "the employer",
            role: "employer",
          },
        ],
      },
      1,
      task,
      questions,
    ).context,
    p = candidate(["Employer supplies terms to the applicant."]);
  const rejected = preparedGuidanceDecision(
    {
      taskId: task.id,
      requestedTask: "procedure",
      sources: [
        {
          ...row(0, 4),
          actor: "c1:a0",
          recipient: "none",
          as: "employer",
          audience: "employer",
          match: false,
          conflict: "direction",
          applies: "conflicting",
        },
      ],
    },
    p,
    c,
    task,
    questions,
  );
  assert.equal(rejected.candidate, null);
  const personal = checkedPreparedActorSelection(
      selection([0], 1, true),
      1,
      task,
      [question],
    ).context,
    accepted = preparedGuidanceDecision(
      { taskId: task.id, requestedTask: "procedure", sources: [row(0)] },
      candidate([
        "If the stated source conditions hold, the applicant may use this route.",
      ]),
      personal,
      task,
      [question],
    ),
    web = [
      {
        ...accepted.candidate!,
        quote: accepted.candidate!.passages[0],
        sourceUpdatedAt: null,
        scopeVerified: true as const,
        guidance: accepted.support,
        guidanceContract: "prepared-guidance-v1" as const,
      },
    ],
    bindings = [
      {
        needIndex: 1,
        need: criterion.need,
        status: "evidence" as const,
        data: [],
        web: [0],
      },
    ],
    packets = evidencePackets([], web, bindings);
  assert.equal(
    answerRequirements(bindings, packets)[0].unresolvedGuidance,
    true,
  );
  assert.throws(
    () =>
      checkAnswerDocument(
        draft("public", "complete"),
        packets,
        answerRequirements(bindings, packets),
      ),
    /GUIDANCE_COVERAGE/,
  );
});

void test("maximal combined metadata refuses before dispatch; bounded four-need requests fit all provider serializers", async (t) => {
  const passages = Array.from(
      { length: 6 },
      (_, i) =>
        `Public source passage ${i}: If the stated conditions hold, the applicant sends the document to the sponsor. ` +
        "Public fixture context. ".repeat(3),
    ),
    web = Array.from({ length: 4 }, (_, i) => {
      const t = preparedCriterionTask({ ...criterion, needIndex: i + 1 }),
        c = checkedPreparedActorSelection(selection(), 1, t, [
          question,
        ]).context,
        p = candidate(passages, "bound" + i),
        decision = preparedGuidanceDecision(
          {
            taskId: t.id,
            requestedTask: "procedure",
            sources: passages.map((_, id) => ({
              ...row(id, 31),
              actor: `c${i + 1}:a1`,
              recipient: `c${i + 1}:a0`,
            })),
          },
          p,
          c,
          t,
          [question],
        );
      return {
        ...decision.candidate!,
        quote: passages[0],
        sourceUpdatedAt: null,
        scopeVerified: true as const,
        guidance: decision.support,
        guidanceContract: "prepared-guidance-v1" as const,
      };
    }),
    bindings = web.map((_, i) => ({
      needIndex: i + 1,
      need: `Procedure facet ${i + 1}`,
      status: "evidence" as const,
      data: [],
      web: [i],
    })),
    sizes: number[] = [];
  let calls = 0;
  let maxCalls = 0;
  const maxTrace: Record<string, unknown>[] = [];
  await writeEvidenceAnswer(
    [],
    web,
    [{ role: "user", content: question }],
    "en",
    sig(),
    true,
    async () => {
      maxCalls++;
      return {};
    },
    undefined,
    undefined,
    (e) => maxTrace.push(e),
    undefined,
    bindings,
  );
  assert.equal(maxCalls, 0);
  assert.ok(maxTrace.some((e) => e.code === "CONTEXT_LIMIT"));
  const bounded = web.map((w, i) => {
    const t = preparedCriterionTask({ ...criterion, needIndex: i + 1 }),
      c = checkedPreparedActorSelection(selection(), 1, t, [question]).context,
      p = candidate([passages[0]], "bound" + i),
      d = preparedGuidanceDecision(
        {
          taskId: t.id,
          requestedTask: "procedure",
          sources: [
            { ...row(0, 31), actor: `c${i + 1}:a1`, recipient: `c${i + 1}:a0` },
          ],
        },
        p,
        c,
        t,
        [question],
      );
    return {
      ...d.candidate!,
      quote: passages[0],
      sourceUpdatedAt: null,
      savedState: "snapshot" as const,
      scopeVerified: true as const,
      guidance: d.support,
      guidanceContract: "prepared-guidance-v1" as const,
    };
  });
  const events: unknown[] = [],
    answer = await writeEvidenceAnswer(
      [],
      bounded,
      [{ role: "user", content: question }],
      "en",
      sig(),
      true,
      async (system, messages, schema, _signal, _admin, _tokens, _profile, purpose) => {
        calls++;
        assert.equal(purpose, calls === 1 ? "evidence-write" : "evidence-verify");
        for (const env of [
          { BRAIN_CHAT_PROVIDER: "openai", BRAIN_OPENAI_ENABLED: "true" },
          { BRAIN_CHAT_PROVIDER: "cloudflare" },
          { BRAIN_CHAT_PROVIDER: "ollama", APP_ENV: "local" },
        ]) {
          const body = serializedChatBody(
            env,
            [{ role: "system", content: system }, ...messages],
            schema,
            purpose,
          );
          sizes.push(Buffer.byteLength(body));
          const budget = modelCallBudget(env.BRAIN_CHAT_PROVIDER, purpose);
          assert.ok(Buffer.byteLength(body) <= budget.maxRequestBytes);
          const parsed = JSON.parse(body);
          assert.equal(
            parsed.max_completion_tokens ?? parsed.options.num_predict,
            budget.maxCompletionTokens,
          );
        }
        return checkedModelOutput(
          schema,
          system.startsWith("Validate")
            ? { result: passing }
            : {
                coverage: "partial",
                blocks: [
                  {
                    kind: "paragraph",
                    headers: [],
                    rows: web.map((_, i) => ({
                      cells: [
                        "If the stated conditions hold, the applicant sends the document to the sponsor.",
                      ],
                      evidence: [i + 1],
                      needs: [i + 1],
                      claimMode: "public",
                      claimRefs: [`${i + 1}:0`],
                    })),
                  },
                ],
              },
        );
      },
      undefined,
      undefined,
      undefined,
      (e) => events.push(e),
      bindings,
    );
  assert.equal(calls, 2, JSON.stringify(events));
  assert.equal(sizes.length, 6);
  t.diagnostic(JSON.stringify({writerBytes:sizes.slice(0,3),verifierBytes:sizes.slice(3),providerOrder:["openai","cloudflare","ollama"],budgets:["openai","cloudflare","ollama"].map(provider=>({provider,writer:modelCallBudget(provider,"evidence-write"),verifier:modelCallBudget(provider,"evidence-verify")})),maxCombinedDispatches:maxCalls}));
  assert.equal(answer.sources.length, 4);
  let oversized = 0;
  await assert.rejects(
    writeEvidenceAnswer(
      [],
      web.map((w, i) => ({
        ...w,
        passages: ["distinct" + i + "x".repeat(20000)],
      })),
      [{ role: "user", content: question }],
      "en",
      sig(),
      true,
      async () => {
        oversized++;
        return {};
      },
    ),
    /SOURCE_RANK_INVALID/,
  );
  assert.equal(
    oversized,
    0,
    "unapproved source expansion cannot buy a provider call",
  );
});

void test("claim-local full passages prevent quantity/role borrowing even when another row cites the neighbor",async()=>{
 const q="I am the employer. How does my employee apply?",c=checkedPreparedActorSelection({ids:[0],intent:"procedure",facets:4,personalEligibility:false,requestedActors:[{audience:"employer",role:"employer",questionIndex:0,requestQuote:"the employer"},{audience:"individual",role:"employee",questionIndex:0,requestQuote:"my employee"}]},1,task,[q]).context,passages=["Äiti 😀\nThe employee applies only if the stated employment condition holds.","The employer pays 700 euros only for the employer procedure."],p=candidate(passages,"two-roles"),d=preparedGuidanceDecision({taskId:task.id,requestedTask:"procedure",sources:[{...row(0,4),as:"employee"},{...row(1,4),actor:"c1:a0",recipient:"c1:a1",as:"employer",audience:"employer"}]},p,c,task,[q]),web=[{...d.candidate!,quote:passages[0],sourceUpdatedAt:null,scopeVerified:true as const,guidance:d.support,guidanceContract:"prepared-guidance-v1"as const}],binding=[{needIndex:1,need:q,status:"evidence"as const,data:[],web:[0]}],packets=evidencePackets([],web,binding),requirements=answerRequirements(binding,packets);
 assert.throws(()=>checkAnswerDocument(draft("public","partial",1,"1:0","The employee pays 700 euros."),packets,requirements),/ANSWER_NUMBER/);
 const first=draft("public","partial",1,"1:0","The employee applies only if the stated employment condition holds."),second={cells:["The employer pays 700 euros only for the employer procedure."],evidence:[1],needs:[1],claimMode:"public",claimRefs:["1:1"]};first.blocks[0].rows.push(second);assert.ok(checkAnswerDocument(first,packets,requirements));
 const borrowed=structuredClone(first);borrowed.blocks[0].rows[0].cells=["The employee pays 700 euros."];assert.throws(()=>checkAnswerDocument(borrowed,packets,requirements),/ANSWER_NUMBER/);
 const resolved=rowEvidenceSupport(first.blocks[0].rows[0]as never,packets);assert.equal(resolved[0].text,passages[0]);assert.equal(resolved[0].guidance!.claims.length,1);assert.equal(resolved[0].guidance!.claims[0].actor,"c1:a1");assert.equal(resolved[0].guidance!.claims[0].recipient,"c1:a0");assert.equal(resolved[0].text.slice(resolved[0].guidance!.claims[0].start,resolved[0].guidance!.claims[0].end),passages[0]);
 const badRange=structuredClone(packets);badRange[0].guidance!.claims[0].start=passages[0].indexOf("😀")+1;assert.throws(()=>rowEvidenceSupport(first.blocks[0].rows[0]as never,badRange),/CLAIM_SUPPORT/);
 let checks=0;const answer=await writeEvidenceAnswer([],web,[{role:"user",content:q}],"en",sig(),true,async(system,messages,schema)=>{if(system.startsWith("Validate")){checks++;const input=JSON.parse(messages[0].content);assert.ok(input.evidence.every((e:{text:string})=>e.text===""));const a=input.statements[0].support[0],b=input.statements[1].support[0];assert.equal(a.text,passages[0]);assert.ok(!a.text.includes("700"));assert.equal(b.text,passages[1]);assert.equal(a.guidance.claims[0].claimRef,"1:0");assert.equal(b.guidance.claims[0].claimRef,"1:1");assert.equal(b.guidance.claims[0].start,0);assert.equal(b.guidance.claims[0].end,passages[1].length);return checkedModelOutput(schema,{result:passing});}return checkedModelOutput(schema,first);},undefined,undefined,undefined,undefined,binding);assert.equal(checks,1);assert.ok(answer.markdown.includes("700"));
});
