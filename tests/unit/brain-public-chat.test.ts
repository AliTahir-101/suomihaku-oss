import test from "node:test";
import assert from "node:assert/strict";
import type { Client } from "pg";
import { publicChatAnswer } from "../../src/lib/brain/public-chat";
import { publicSelection } from "../../src/lib/brain/public-chat-contract";
import {
  routingHistory,
  previousSelection,
} from "../../src/lib/brain/conversation-context";
import { validateEvidence } from "../../src/lib/brain/orchestrator";
const selection = {
  topic: "languages",
  areas: ["KU179"],
  year: "latest",
  detail: "ur",
};
void test("public answers preserve dates, zero, withheld values and context in four languages", async () => {
  for (const language of ["en", "fi", "sv", "ru"] as const) {
    for (const [value, status] of [
      ["239", "observed"],
      ["0", "observed"],
      [null, "suppressed"],
    ] as const) {
      let reads = 0;
      const db = {
        query: async () => ({
          rows:
            ++reads === 1
              ? [
                  {
                    dataset_key: "languages-municipalities-2026",
                    period: "2025",
                  },
                ]
              : [
                  {
                    area_code: "KU179",
                    measure_code: "vaerak-vaesto",
                    value,
                    status,
                    source_url:
                      "https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11rm.px/",
                    version_id: "v",
                    source_updated_at: null,
                    retrieved_at: "2026-10-16T00:00:00Z",
                  },
                ],
        }),
      } as unknown as Pick<Client, "query">;
      const answer = await publicChatAnswer(db, selection, language);
      validateEvidence(answer);
      assert.equal(answer.sources[0].sourceUpdatedAt, undefined);
      assert.equal(answer.sources[0].period, "2025");
      assert.equal(answer.tables?.length, 1);
      const cell = answer.tables![0].rows[0].at(-1)!;
      if (value !== null) assert.ok(cell.startsWith(value));
      else assert.ok(!cell.startsWith("0"));
      assert.ok(answer.tables![0].caption?.includes("2025"));
      if (value !== null) assert.ok(answer.markdown.includes(`**${value} `));
      else assert.ok(!answer.markdown.includes("**0 "));
      assert.deepEqual(
        previousSelection(
          routingHistory([{ role: "assistant", content: answer.markdown }]),
        ),
        { ...selection, year: "2025" },
      );
    }
  }
});
void test("missing published data retains the requested place and quarter for follow-ups without fabricated sources", async () => {
  const db = { query: async () => ({ rows: [] }) } as unknown as Pick<
    Client,
    "query"
  >;
  for (const language of ["en", "fi", "sv", "ru"] as const) {
    const p = { topic: "rents", areas: ["KU091"], year: "2026Q2", detail: "2" };
    const answer = await publicChatAnswer(db, p, language);
    assert.deepEqual(answer.sources, []);
    assert.deepEqual(
      previousSelection(
        routingHistory([{ role: "assistant", content: answer.markdown }]),
      ),
      p,
    );
  }
});
void test("public chat plans reject extra SQL, invalid dimensions and unbounded selections", () => {
  for (const p of [
    { ...selection, sql: "SELECT * FROM User" },
    { ...selection, detail: "ur';DROP TABLE User" },
    { ...selection, areas: ["User"] },
    { ...selection, year: "2025Q1" },
    { ...selection, areas: Array(5).fill("KU179") },
  ])
    assert.throws(() => publicSelection(p));
});
