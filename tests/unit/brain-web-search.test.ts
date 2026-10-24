import test from "node:test";
import assert from "node:assert/strict";
import {
  officialHits,
  officialUrl,
  publicQuery,
  webEnabled,
} from "../../src/lib/brain/web-policy";
import { runWebSearch, relevantExcerpt } from "../../src/lib/brain/web-search";
import { webAnswer } from "../../src/lib/brain/web-answer";
const plan = {
  route: "web" as const,
  query: "Kela card apply",
  terms: ["Kela", "card"],
  action: true,
  statisticsQuestion: "",
};
void test("only top ten results, exact official hosts, no duplicates", () => {
  const hits = officialHits({
    web: {
      results: [
        ...Array(10).fill({ url: "https://evil.example/", title: "Kela card" }),
        { url: "https://www.kela.fi/kela-card", title: "Kela card" },
      ],
    },
  });
  assert.equal(hits.length, 0);
  for (const url of [
    "https://kela.fi.evil.example/",
    "http://www.kela.fi/",
    "https://www.kela.fi/login",
    "https://www.kela.fi/x?token=a",
  ])
    assert.throws(() => officialUrl(url));
  for (const q of ["hello@example.org", "my ID 123456", "https://example.com"])
    assert.throws(() => publicQuery(q));
  assert.equal(
    webEnabled(
      {
        APP_ENV: "production",
        BRAIN_PREVIEW_ENABLED: "true",
        BRAIN_CHAT_PROVIDER: "ollama",
        BRAIN_WEB_ENABLED: "true",
      },
      true,
    ),
    false,
  );
});
void test("action request must not return a definition as guidance", () => {
  assert.equal(
    relevantExcerpt(
      "<main><p>The Kela card is a health insurance card for residents.</p></main>",
      plan,
    ),
    null,
  );
  assert.match(
    relevantExcerpt(
      "<main><p>You can apply for a Kela card by submitting an application to Kela.</p></main>",
      plan,
    )!,
    /apply/,
  );
});
void test("bounded reading and four-language sourced original quotations", async () => {
  let reads = 0;
  let reserved = false;
  const evidence = await runWebSearch(plan, new AbortController().signal, {
    reserve: async () => {
      reserved = true;
    },
    search: async () => {
      assert.ok(reserved);
      return {
        web: {
          results: ["one", "two", "three", "four"].map((x) => ({
            url: "https://www.kela.fi/" + x,
            title: "Kela card",
          })),
        },
      };
    },
    read: async (url) => {
      reads++;
      return {
        url,
        html: "<main><p>You can apply for a Kela card by submitting an application to Kela.</p></main>",
        retrievedAt: "2026-10-17T10:00:00Z",
      };
    },
  });
  assert.equal(reads, 2);
  for (const lang of ["en", "fi", "sv", "ru"] as const) {
    const r = webAnswer(evidence, lang);
    assert.equal(r.sources.length, 2);
    assert.match(r.markdown, /> You can apply/);
    assert.ok(r.sources.every((s) => s.retrievedAt?.startsWith("2026-10-17")));
    assert.ok(!r.markdown.includes("Page date"));
  }
});

void test("guidance preserves bounded neighboring conditions", async () => {
  const { boundedPassageContext } =
    await import("../../src/lib/brain/web-search");
  const quote = "These insurance conditions apply to self-employed people.";
  const html =
    "<main><p>Read the requirements together before applying.</p><p>" +
    quote +
    "</p><ul>" +
    Array.from(
      { length: 10 },
      (_, i) => "<li>Condition number " + i + " must also be checked.</li>",
    ).join("") +
    "</ul></main>";
  const result = boundedPassageContext(html, quote);
  assert.equal(result[0], quote);
  assert.ok(result.some((p) => p.includes("Condition number 0")));
  assert.ok(result.length <= 6);
});

void test("Finnish provider titles and inflected passages remain retrievable for translated questions", async () => {
  const { retrievalTermScore } = await import("../../src/lib/brain/web-search");
  const request = {
    ...plan,
    action: false,
    query: "hospital locations Jyvaskyla",
    terms: ["hospitals", "Jyvaskyla"],
    finnishQuery: "Jyväskylässä sairaaloita",
    facilityIntent: "discover" as const,
  };
  assert.ok(retrievalTermScore("Sairaala Nova", request) > 0);
  assert.ok(
    relevantExcerpt(
      "<main><p>Sairaala Nova sijaitsee Jyväskylässä osoitteessa Hoitajantie 3.</p></main>",
      request,
    ),
  );
  assert.equal(retrievalTermScore("Tax card applications", request), 0);
  const { sourcePolicy } = await import("../../src/lib/brain/web-policy");
  assert.equal(
    sourcePolicy("https://www.hyvaks.fi/sairaala-nova").mode,
    "quote",
  );
});

void test("retrieval deadline preserves completed sources and stops further searches", async () => {
  let searches = 0,
    reads = 0;
  const rows = await runWebSearch(
    plan,
    new AbortController().signal,
    {
      reserve: async () => {},
      search: async () => {
        searches++;
        return {
          web: {
            results: [
              { url: "https://www.kela.fi/one", title: "Kela card" },
              { url: "https://www.kela.fi/two", title: "Kela card" },
            ],
          },
        };
      },
      read: async (url, signal) => {
        reads++;
        if (reads === 2)
          await new Promise<void>((resolve, reject) => {
            const timer = setTimeout(resolve, 1000);
            signal.addEventListener(
              "abort",
              () => {
                clearTimeout(timer);
                reject(signal.reason);
              },
              { once: true },
            );
          });
        return {
          url,
          html: "<main><p>You can apply for a Kela card by submitting an application to Kela.</p></main>",
          retrievedAt: "2026-10-18T10:00:00Z",
        };
      },
    },
    30,
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].url, "https://www.kela.fi/one");
  assert.equal(searches, 1);
  assert.equal(reads, 2);
});
void test("parent cancellation still aborts retrieval rather than returning a result", async () => {
  const parent = new AbortController();
  parent.abort(new Error("cancelled"));
  await assert.rejects(
    runWebSearch(plan, parent.signal, {
      reserve: async () => {},
      search: async () => {
        throw Error("must not search");
      },
      read: async () => {
        throw Error("must not read");
      },
    }),
    /cancelled/,
  );
});
void test("semantically selected saved passages survive cross-language title and action matching", async () => {
  const passage =
    "Etuuden palauttaminen\nJos olet saanut liikaa tukea, ota yhteyttä Kelaan. Tarkista päätöksessä ilmoitetut ohjeet.";
  let searched = false;
  const rows = await runWebSearch(
    {
      ...plan,
      query: "What should I do about a benefit overpayment?",
      terms: ["benefit", "overpayment"],
    },
    AbortSignal.timeout(3000),
    {
      cached: async () => [
        {
          url: "https://www.kela.fi/jos-etuutta-on-maksettu-liikaa",
          title: "Etuuden palauttaminen",
        },
      ],
      reserve: async () => {
        searched = true;
      },
      search: async () => {
        throw Error("Unexpected web search");
      },
      read: async (url) => ({
        url,
        html: "<main><p>" + passage + "</p></main>",
        savedPassages: [passage],
        savedState: "fresh",
        retrievedAt: "2026-10-19T00:00:00Z",
      }),
    },
  );
  assert.equal(searched, false);
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0].passages, [passage]);
  assert.ok(rows[0].quote?.includes("liikaa tukea"));
});
