import test from "node:test";
import assert from "node:assert/strict";
import {
  assessEvidence,
  evidenceAssertions,
} from "../../scripts/ingestion-evidence";
import {
  checkpointReads,
  databaseFailureCode,
} from "../../scripts/ingestion-check-runtime";
void test("every reviewed case requires evidence even at the old canonical URL", () => {
  for (const [id, assertions] of Object.entries(evidenceAssertions)) {
    assert.equal(assessEvidence(id, []).pass, false);
    for (const a of assertions) {
      const url = "https://" + a.host + "/any-reviewed-page-alias";
      assert.equal(
        assessEvidence(id, [{ url, passages: [a.facts.join(" ")] }]).pass,
        true,
      );
      assert.equal(
        assessEvidence(id, [
          { url, passages: ["A related title without the answer."] },
        ]).pass,
        false,
      );
      assert.equal(
        assessEvidence(id, [
          { url: "https://attacker.example/", passages: [a.facts.join(" ")] },
        ]).pass,
        false,
      );
    }
  }
});
void test("moving away, benefit-specific changes and missing conditions are not evidence of moving to Finland", () => {
  for (const text of [
    "When you move to live abroad, you need to inform Kela if you are receiving Kela benefits",
    "Notify Kela of changes in your circumstances: you move or become homeless",
    "Tee myös ilmoitus Suomeen muutosta OmaKelassa",
    "Ilmoita Kelaan, jos olet muuttanut Suomeen",
  ])
    assert.equal(
      assessEvidence("move", [
        {
          url: "https://www.kela.fi/web/lattlast/meddela-om-flytten",
          passages: [text],
        },
      ]).pass,
      false,
    );
});
void test("one transient read retry is recorded and shared across cases; no retry-until-pass", async () => {
  const reads = checkpointReads();
  let calls = 0;
  const result = await reads.run(
    "first",
    AbortSignal.timeout(1000),
    async () => {
      calls++;
      if (calls === 1)
        throw {
          meta: { driverAdapterError: { cause: { originalCode: "57014" } } },
        };
      return "evidence";
    },
  );
  assert.equal(result, "evidence");
  assert.equal(calls, 2);
  assert.equal(reads.recoveries[0].code, "57014");
  await assert.rejects(
    reads.run("next", AbortSignal.timeout(1000), async () => {
      calls++;
      throw Object.assign(Error("timeout"), { code: "57014" });
    }),
  );
  assert.equal(calls, 3);
  assert.equal(reads.recoveries.length, 1);
});
void test("content, permission, provider, and expired-deadline failures never receive retries", async () => {
  for (const error of [
    Error("EVIDENCE_FAILURE"),
    Error("SOURCE_UNTRUSTED_TEXT"),
    { code: "42501" },
    { status: 429 },
    Error("57014 mentioned in source text"),
  ]) {
    const reads = checkpointReads();
    let calls = 0;
    await assert.rejects(
      reads.run("case", AbortSignal.timeout(1000), async () => {
        calls++;
        throw error;
      }),
    );
    assert.equal(calls, 1);
    assert.equal(reads.recoveries.length, 0);
  }
  const reads = checkpointReads();
  let calls = 0;
  await assert.rejects(
    reads.run("aborted", AbortSignal.abort(), async () => {
      calls++;
      return false;
    }),
  );
  assert.equal(calls, 0);
  assert.equal(databaseFailureCode({ cause: { code: "57014" } }), "57014");
});
void test("a false evidence result is returned once and never treated as a transient error", async () => {
  const reads = checkpointReads();
  let calls = 0;
  assert.equal(
    await reads.run("wrong", AbortSignal.timeout(1000), async () => {
      calls++;
      return false;
    }),
    false,
  );
  assert.equal(calls, 1);
  assert.equal(reads.recoveries.length, 0);
});

void test("a correct source cannot hide an unsupported companion for any scenario", () => {
  for (const [id, rules] of Object.entries(evidenceAssertions)) {
    const rule = rules[0];
    assert.equal(
      assessEvidence(id, [
        {
          url: "https://" + rule.host + "/supported",
          passages: [rule.facts.join(" ")],
        },
        {
          url: "https://" + rule.host + "/unrelated",
          passages: ["Unrelated guidance does not support this question."],
        },
      ]).pass,
      false,
    );
  }
});
