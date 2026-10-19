import test from "node:test";
import assert from "node:assert/strict";
import { runWebSearch } from "../../src/lib/brain/web-search";
const plan = {
  route: "web" as const,
  query: "identity card application instructions",
  terms: ["identity", "card"],
  action: true,
  authority: "poliisi" as const,
  service: "identity card",
  statisticsQuestion: "",
};
const police = ["one", "two", "three"].map((n) => ({
  url: `https://poliisi.fi/en/identity-card-${n}`,
  title: "Identity card",
}));
void test("blocked authority pages leave one read for an approved official alternative", async () => {
  let searches = 0;
  const reads: string[] = [];
  const rows = await runWebSearch(plan, new AbortController().signal, {
    reserve: async () => {},
    search: async () => ({
      web: {
        results:
          ++searches === 1
            ? police
            : [
                {
                  url: "https://www.suomi.fi/services/identity-card",
                  title: "Identity card",
                },
              ],
      },
    }),
    read: async (url) => {
      reads.push(url);
      if (url.includes("poliisi.fi")) throw Error("WEB_ROBOTS");
      return {
        url,
        html: "<main><p>You can apply for an identity card through the police service.</p></main>",
        retrievedAt: "2026-10-17",
      };
    },
  });
  assert.equal(searches, 2);
  assert.equal(reads.length, 3);
  assert.equal(rows.length, 1);
  assert.ok(rows[0].url.includes("suomi.fi"));
  assert.ok(rows[0].quote);
});
void test("failed page reads retain links without inventing evidence", async () => {
  const rows = await runWebSearch(plan, new AbortController().signal, {
    reserve: async () => {},
    search: async () => ({ web: { results: police } }),
    read: async () => {
      throw Error("WEB_ROBOTS");
    },
  });
  assert.equal(rows.length, 2);
  assert.ok(
    rows.every((r) => r.quote === null && r.readStatus === "unavailable"),
  );
});
