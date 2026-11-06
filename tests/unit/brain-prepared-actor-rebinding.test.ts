import test from "node:test";
import assert from "node:assert/strict";
import { selectPreparedCriterionEvidence } from "../../src/lib/brain/prepared-source-selection";
import { preparedSourceContext } from "../../src/lib/brain/prepared-source-context";
import { preparedCriterionTask } from "../../src/lib/brain/prepared-criterion-task";
import { checkedModelOutput } from "../../src/lib/brain/openai-schema";
import type { GenerationCandidate } from "../../src/lib/brain/generation-reader";
import { guidanceWire } from "../fixtures/brain-guidance-wire";

// This file deliberately imports ONLY pre-existing public entrypoints. It can
// run against the unchanged main source to demonstrate the baseline failure.
const question = "Explain my application and my employer duties.", task = preparedCriterionTask({ needIndex: 1, query: "Individual application steps", finnishQuery: "Hakijan omat hakuvaiheet" });
const candidate: GenerationCandidate = { url: "https://migri.fi/en/fixture", title: "Synthetic two-role guide", pageContext: "Separate applicant and employer tasks", sourceId: "fixture", kind: "webChunks", language: "en", fingerprint: "fixture", retrievedAt: "2026-10-20T10:28:56.989Z", passages: ["Employer duties\nThe employer supplies the employment terms."] };

void test("criterion selection's individual actor cannot be replaced by a schema-valid page-local employer table", async () => {
  let calls = 0;
  const result = await selectPreparedCriterionEvidence([candidate], preparedSourceContext([{ role: "user", content: question }], task.query), [task.query], AbortSignal.timeout(5000), {
    embed: async () => { throw Error("NO_REAL_EMBEDDING"); },
    generate: async (_system, messages, schema) => {
      calls++; const properties = (schema as { properties: Record<string, unknown> }).properties;
      if (Object.hasOwn(properties, "ids")) {
        return checkedModelOutput(schema, Object.hasOwn(properties, "requestedActors")
          ? { ids: [0], ...(Object.hasOwn(properties,"intent")?{intent:"procedure",facets:4,personalEligibility:false}:{}),requestedActors: [{ audience: "individual", questionIndex: 0, requestQuote: "my application",...(Object.hasOwn(properties,"intent")?{role:"applicant"}:{}) }] }
          : { ids: [0] });
      }
      const input = JSON.parse(messages[0].content);
      const source = { id: 0, evidenceKind: "substantive", applicability: "direct", evidenceScope: "Employer supplies employment terms", evidenceAudience: "employer", conflict: "none", scopeMatches: true };
      // Both branches are schema-valid for their respective code versions.
      // Baseline can redefine its role here and incorrectly returns evidence.
      // Candidate resolves c1:a0 to the prior individual and must reject it.
      if (Object.hasOwn(properties, "requestedActors")) return checkedModelOutput(schema, { taskId: "c1", requestedActors: [{ audience: "employer", requestQuote: "my employer duties" }], requestedTask: "procedure", sources: [{ ...source, actorId: 0 }] });
      assert.equal(input.actorContext.actors[0].audience, "individual");
      if(Object.hasOwn(input.actorContext,"intent"))return checkedModelOutput(schema,guidanceWire({taskId:"c1",requestedTask:"procedure",sources:[{id:0,actor:"c1:a0",recipient:"none",as:"employer",kind:"substantive",applies:"direct",audience:"employer",conflict:"none",match:true,mode:"case",facets:4}]}));
      return checkedModelOutput(schema, { taskId: "c1", requestedTask: "procedure", sources: [{ ...source, actorId: "c1:a0" }] });
    },
  }, task);
  assert.equal(calls, 2);
  assert.deepEqual(result, [], "same criterion cannot swap an already selected actor merely because the source addresses another role");
});
