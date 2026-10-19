import {
  sourceFallback,
  sourceFallbackCopy,
} from "../../src/lib/brain/web-source-fallback";
import test from "node:test";
import assert from "node:assert/strict";
import { runWebSearch, relevantExcerpt } from "../../src/lib/brain/web-search";
import {
  webAnswer,
  combineAnswers,
  webCopy,
} from "../../src/lib/brain/web-answer";
import { checkedWebPlan } from "../../src/lib/brain/web-plan";
const plan = {
  route: "web" as const,
  query: "Kela card apply",
  terms: ["Kela", "card"],
  action: true,
  statisticsQuestion: "",
  authority: "kela" as const,
};
void test("refines once, ignores wrong authority, no evidence-free answer", async () => {
  let searches = 0,
    reads = 0,
    reserves = 0;
  const rows = await runWebSearch(plan, new AbortController().signal, {
    reserve: async () => {
      reserves++;
    },
    search: async () => {
      searches++;
      return {
        web: {
          results:
            searches === 1
              ? [
                  {
                    url: "https://official-search.example.test/en/individuals/",
                    title: "Kela card",
                  },
                ]
              : [{ url: "https://www.kela.fi/kela-card", title: "Kela card" }],
        },
      };
    },
    read: async (url) => {
      reads++;
      return {
        url,
        html: "<main><p>The Kela card is a health insurance card.</p></main>",
        retrievedAt: "2026-10-17T00:00:00Z",
      };
    },
  });
  assert.equal(searches, 2);
  assert.equal(reserves, 2);
  assert.equal(reads, 1);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].quote, null);
  assert.equal(rows[0].readStatus, "no-passage");
  for (const lang of ["en", "fi", "sv", "ru"] as const) {
    const answer = sourceFallback(rows, lang, "passage");
    assert.ok(answer.markdown.includes(sourceFallbackCopy[lang].passage));
    assert.equal(answer.sources.length, 1);
  }
});
void test("maximum three failed page reads across attempts; no duplicate fetching", async () => {
  let reads = 0;
  await runWebSearch(plan, new AbortController().signal, {
    reserve: async () => {},
    search: async () => ({
      web: {
        results: [1, 2, 3, 4, 5].map((n) => ({
          url: "https://www.kela.fi/card-" + n,
          title: "Kela card",
        })),
      },
    }),
    read: async () => {
      reads++;
      throw Error("timeout");
    },
  });
  assert.equal(reads, 3);
});
void test("redirected authority cannot satisfy request; broad answer discloses partial coverage", async () => {
  const rows = await runWebSearch(plan, new AbortController().signal, {
    reserve: async () => {},
    search: async () => ({
      web: {
        results: [{ url: "https://www.kela.fi/kela-card", title: "Kela card" }],
      },
    }),
    read: async () => ({
      url: "https://official-search.example.test/en/individuals/",
      html: "<main><p>Apply for a Kela card by submitting the form.</p></main>",
      retrievedAt: "2026-10-17T00:00:00Z",
    }),
  });
  assert.equal(rows.length, 0);
  for (const lang of ["en", "fi", "sv", "ru"] as const) {
    const result = webAnswer(
      [
        {
          url: "https://www.kela.fi/kela-card",
          title: "Kela card",
          quote: "Apply for a Kela card using the form.",
          retrievedAt: "2026-10-17T00:00:00Z",
          sourceUpdatedAt: null,
        },
      ],
      lang,
      true,
    );
    assert.ok(result.markdown.includes(webCopy[lang].partial));
  }
});
void test("combined answers retain dates and adjust citations; reject uncontrolled authority", () => {
  const result = combineAnswers(
    {
      markdown: "**2025**: 100 [1](#source-1)",
      sources: [
        { url: "https://www.kela.fi/", period: "2025", version: "fixture" },
      ],
    },
    {
      markdown: "Instruction [1](#source-1)",
      sources: [
        { url: "https://dvv.fi/", period: "unknown", version: "fixture" },
      ],
    },
  );
  assert.match(result.markdown, /Instruction \[2\]\(#source-2\)/);
  assert.match(result.markdown, /2025/);
  assert.equal(result.sources.length, 2);
  assert.throws(() =>
    checkedWebPlan({ ...plan, authority: "https://evil.example" }),
  );
});

void test("applying for a card excludes status checks, incomplete lists and bank code cards", () => {
  const p = { ...plan, query: "how to apply for Kela card" };
  for (const text of [
    "Go to OmaKela to see if Kela has made a decision on your application.",
    "Kela will send a Kela card automatically to",
    "Select the method to log in to OmaKela such as a bank code card.",
  ])
    assert.equal(relevantExcerpt(`<main><p>${text}</p></main>`, p), null);
  assert.match(
    relevantExcerpt(
      "<main><p>Kela will send a Kela card automatically to</p><p>You can apply for a Kela card either on a form or in OmaKela.</p></main>",
      p,
    )!,
    /You can apply/,
  );
});
