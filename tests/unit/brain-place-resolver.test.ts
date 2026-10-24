import test from "node:test";
import assert from "node:assert/strict";
import { resolvePlaceMentions } from "../../src/lib/brain/place-resolver";
void test("place resolution requires a real question span and a catalogue code", async () => {
  const q = "Vertaa Helsinkiä ja Turkua.";
  assert.deepEqual(
    await resolvePlaceMentions(
      q,
      AbortSignal.timeout(1000),
      true,
      async () => ({
        matches: [
          { text: "Helsinkiä", code: "KU091" },
          { text: "Turkua", code: "KU853" },
        ],
      }),
    ),
    ["KU091", "KU853"],
  );
  assert.deepEqual(
    await resolvePlaceMentions(
      "Which place in Finland?",
      AbortSignal.timeout(1000),
      true,
      async () => ({ matches: [] }),
    ),
    [],
  );
  for (const raw of [
    { matches: [{ text: "Helsinkiä", code: "09100" }] },
    { matches: [{ text: "Espoo", code: "KU049" }] },
    { matches: [{ text: "Helsinkiä", code: "KU091", sql: "SELECT *" }] },
  ])
    await assert.rejects(() =>
      resolvePlaceMentions(q, AbortSignal.timeout(1000), true, async () => raw),
    );
});

void test("invalid place spans receive only one repair and are never accepted unchanged", async () => {
  let calls = 0;
  const result = await resolvePlaceMentions(
    "Vantaan palvelut",
    AbortSignal.timeout(1000),
    true,
    async (_system, messages) => {
      calls++;
      if (calls === 1) return { matches: [{ text: "Vantaa", code: "KU999" }] };
      assert.ok(JSON.parse(messages[0].content).rejected);
      return { matches: [{ text: "Vantaan", code: "KU092" }] };
    },
  );
  assert.equal(calls, 2);
  assert.deepEqual(result, ["KU092"]);
  calls = 0;
  await assert.rejects(
    () =>
      resolvePlaceMentions(
        "Vantaan palvelut",
        AbortSignal.timeout(1000),
        true,
        async () => {
          calls++;
          return { matches: [{ text: "Espoo", code: "KU049" }] };
        },
      ),
    /PLACE_DECISION/,
  );
  assert.equal(calls, 2);
});
