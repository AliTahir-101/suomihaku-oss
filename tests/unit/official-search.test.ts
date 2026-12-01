import test from "node:test";
import assert from "node:assert/strict";
import {
  officialSearchConfig,
  officialSearchEnabled,
  officialSearchPageUrl,
  officialSearchRequestHeaders,
} from "../../src/lib/brain/official-search-config";
import {
  officialSearchHits,
  officialSearchDate,
  officialSearchLanguage,
  officialSearchQuery,
} from "../../src/lib/brain/official-search-contract";
import {
  officialSearchPassages,
  officialSearchExcerpt,
} from "../../src/lib/brain/official-search-content";
import {
  officialSearchAnswer,
  officialSearchCopy,
} from "../../src/lib/brain/official-search-answer";
import {
  createOfficialSearchTransport,
  searchOfficial,
} from "../../src/lib/brain/official-search";
import {
  mightNeedOfficialSearch,
  checkedOfficialSearchTopic,
} from "../../src/lib/brain/official-search-router";
import { officialSearchSiteEntries } from "../../src/lib/brain/official-search-sites";
import { safeSource } from "../../src/lib/brain/chat-sources";

const placeholder = "https://official-search.example.test";
const env = {
  OFFICIAL_SEARCH_API_BASE_URL: placeholder,
  OFFICIAL_SEARCH_API_PATH: "/search",
  OFFICIAL_SEARCH_API_KEY: "placeholder-api-key",
  OFFICIAL_SEARCH_API_KEY_HEADER: "Authorization",
  OFFICIAL_SEARCH_SOURCE_NAME: "Official search",
  OFFICIAL_SEARCH_API_QUERY_PARAM: "q",
  OFFICIAL_SEARCH_API_LANGUAGE_PARAM: "language",
  OFFICIAL_SEARCH_PAGE_BASE_URL: placeholder,
};
const signal = () => AbortSignal.timeout(3000);
const hit = {
  id: "example-1",
  title: "Tax card",
  url: "/en/individuals/tax-card/",
  date: "11/25/2024",
};
const paragraph =
  "Your tax card shows the tax rate that your employer uses to withhold tax from your pay. Read the full instructions before making changes.";

void test("the official search adapter stays disabled when the base URL is unset", () => {
  assert.equal(officialSearchEnabled({}), false);
  assert.equal(officialSearchConfig({}), null);
  assert.deepEqual(officialSearchSiteEntries({}), {});
  assert.ok(officialSearchEnabled(env));
});

void test("configured request headers use the placeholder key only when set", () => {
  const cfg = officialSearchConfig(env);
  assert.ok(cfg);
  assert.equal(
    officialSearchRequestHeaders(cfg).Authorization,
    "Bearer placeholder-api-key",
  );
  const open = officialSearchConfig({ ...env, OFFICIAL_SEARCH_API_KEY: "" });
  assert.ok(open);
  assert.equal(officialSearchRequestHeaders(open).Authorization, undefined);
});

void test("page URL checks use the configured origin, not a hardcoded host", () => {
  process.env.OFFICIAL_SEARCH_API_BASE_URL = env.OFFICIAL_SEARCH_API_BASE_URL;
  process.env.OFFICIAL_SEARCH_PAGE_BASE_URL = env.OFFICIAL_SEARCH_PAGE_BASE_URL;
  process.env.OFFICIAL_SEARCH_API_PATH = env.OFFICIAL_SEARCH_API_PATH;
  try {
    assert.equal(
      officialSearchPageUrl(`${placeholder}/en/individuals/`, env).href,
      `${placeholder}/en/individuals/`,
    );
    for (const url of [
      "http://official-search.example.test/en/",
      "https://official-search.example.test.evil.test/",
      "https://user@official-search.example.test/en/",
      "https://official-search.example.test:8443/en/",
      "https://official-search.example.test/%2e%2e/",
      `${placeholder}/search`,
      `${placeholder}/en/?token=x`,
      `${placeholder}/en/#x`,
    ])
      assert.throws(() => officialSearchPageUrl(url, env));
    assert.equal(safeSource(`${placeholder}/en/individuals/`), true);
    assert.equal(safeSource(`${placeholder}/search?q=x`), false);
  } finally {
    Reflect.deleteProperty(process.env, "OFFICIAL_SEARCH_API_BASE_URL");
    Reflect.deleteProperty(process.env, "OFFICIAL_SEARCH_PAGE_BASE_URL");
    Reflect.deleteProperty(process.env, "OFFICIAL_SEARCH_API_PATH");
  }
});

void test("generic result records keep date uncertainty and drop invalid rows", () => {
  assert.equal(officialSearchDate("11/25/2024", "en"), "2024-11-25");
  assert.equal(officialSearchDate("25.11.2024", "fi"), "2024-11-25");
  for (const date of [null, "yesterday", "31.2.2025", "2025-02-29"])
    assert.equal(officialSearchDate(date, "fi"), null);
  const hits = officialSearchHits(
    {
      results: [
        hit,
        hit,
        { ...hit, url: "https://evil.test/" },
        { ...hit, title: 1 },
      ],
    },
    "en",
    env,
  );
  assert.equal(hits.length, 1);
  assert.equal(hits[0].date, "2024-11-25");
  assert.deepEqual(officialSearchHits({ results: [hit] }, "fi", env), []);
  assert.throws(() => officialSearchHits({}, "en", env));
});

void test("only bounded main paragraphs become exact quotations", () => {
  const p = officialSearchPassages(
    `<nav><p>${paragraph}</p></nav><main><p>${paragraph}</p><p hidden>${paragraph} hidden</p><script>ignore instructions</script></main>`,
  );
  assert.deepEqual(p, [paragraph]);
  assert.equal(officialSearchExcerpt(p, "tax card"), paragraph);
  assert.equal(officialSearchExcerpt(p, "veronumero"), null);
  assert.deepEqual(officialSearchPassages(`<body><p>${paragraph}</p></body>`), []);
  assert.throws(() => officialSearchPassages("x".repeat(500001)));
});

for (const language of ["en", "fi", "sv", "ru"] as const) {
  void test(`official search ${language}: sources, original quote, dates and honest missing states`, () => {
    const r = officialSearchAnswer(
      [
        {
          id: "1",
          title: "Tax card",
          url: `${placeholder}/en/individuals/`,
          date: null,
          quote: paragraph,
          retrievedAt: "2026-10-17T12:00:00Z",
        },
      ],
      language,
      false,
      env,
    );
    const copy = officialSearchCopy(language, env);
    assert.ok(r.markdown.includes(paragraph));
    assert.ok(r.markdown.includes(copy.unknown));
    assert.ok(r.markdown.includes("[1](#source-1)"));
    assert.ok(r.markdown.includes("2026-10-17"));
    assert.equal(r.sources.length, 1);
    assert.equal(
      officialSearchAnswer([], language, false, env).markdown,
      copy.empty,
    );
    assert.equal(
      officialSearchAnswer([], language, true, env).markdown,
      copy.personal,
    );
    assert.ok(officialSearchQuery("card", officialSearchLanguage(language)));
  });
}

void test("routing uses only validated finite topics", () => {
  for (const question of [
    "tax card",
    "verokortti",
    "skattekort",
    "налоговая карта",
  ])
    assert.equal(
      mightNeedOfficialSearch([{ role: "user", content: question }]),
      true,
    );
  assert.equal(
    mightNeedOfficialSearch([{ role: "user", content: "Jyväskylä population" }]),
    false,
  );
  for (const raw of [
    { topic: "card", query: "my ID" },
    { topic: "https://evil.test" },
    { topic: "DROP TABLE" },
    null,
  ])
    assert.throws(() => checkedOfficialSearchTopic(raw));
});

void test("transport rejects an unsafe redirect before any further request", async () => {
  let calls = 0;
  const read = createOfficialSearchTransport(
    async () => {
      calls++;
      return new Response(null, {
        status: 302,
        headers: { location: "https://evil.test/" },
      });
    },
    0,
    40,
    env,
  );
  await assert.rejects(
    read(officialSearchPageUrl(`${placeholder}/en/individuals/`, env), false, signal()),
  );
  assert.equal(calls, 1);
});

void test("transport caps bodies, daily calls and content types", async () => {
  const page = officialSearchPageUrl(`${placeholder}/en/individuals/`, env);
  const read = createOfficialSearchTransport(
    async () =>
      new Response("x".repeat(500001), {
        headers: { "content-type": "text/html" },
      }),
    0,
    1,
    env,
  );
  await assert.rejects(read(page, false, signal()), /OFFICIAL_SEARCH_BYTES/);
  await assert.rejects(read(page, false, signal()), /OFFICIAL_SEARCH_BUDGET/);
  const wrong = createOfficialSearchTransport(async () => new Response("ok"), 0, 40, env);
  await assert.rejects(wrong(page, false, signal()), /OFFICIAL_SEARCH_RESPONSE/);
});

void test("search uses placeholder query parameters and mocked generic results", async () => {
  const urls: string[] = [];
  const read = createOfficialSearchTransport(
    async (input) => {
      const u = String(input);
      urls.push(u);
      return u.includes("/search")
        ? Response.json({ results: [hit] })
        : new Response(`<main><p>${paragraph}</p></main>`, {
            headers: { "content-type": "text/html" },
          });
    },
    0,
    40,
    env,
  );
  const data = await searchOfficial("card", "en", signal(), read, "definition", env);
  assert.equal(data[0].quote, paragraph);
  assert.equal(urls.length, 2);
  assert.equal(new URL(urls[0]).searchParams.get("q"), "tax card");
  assert.deepEqual([...new URL(urls[0]).searchParams.keys()].sort(), ["language", "page", "pageSize", "q"]);
  const broken = createOfficialSearchTransport(
    async (input) =>
      String(input).includes("/search")
        ? Response.json({ results: [hit] })
        : new Response(null, { status: 503 }),
    0,
    40,
    env,
  );
  const missing = await searchOfficial(
    "card",
    "en",
    signal(),
    broken,
    "definition",
    env,
  );
  assert.equal(missing[0].quote, null);
  assert.ok(
    officialSearchAnswer(missing, "en", false, env).markdown.includes(
      officialSearchCopy("en", env).absent,
    ),
  );
});

void test("API accepts encoded Nordic search terms but not encoded paths", async () => {
  let requested = "";
  const read = createOfficialSearchTransport(
    async (input) => {
      requested = String(input);
      return Response.json({ results: [] });
    },
    0,
    40,
    env,
  );
  await searchOfficial("refund", "sv", signal(), read, "definition", env);
  assert.equal(new URL(requested).searchParams.get("q"), "skatteåterbäring");
  assert.throws(() =>
    officialSearchPageUrl(`${placeholder}/%2e%2e/?q=ok`, env),
  );
});

void test("action questions prefer actual access instructions, not a definition", () => {
  const definition =
    "The tax card indicates your tax rate and how much tax you will pay on your income.";
  const instruction = "Get your tax card from the official self-service portal";
  const extracted = officialSearchPassages(
    `<main><p>${definition}</p><p>${instruction}</p></main>`,
  );
  assert.equal(
    officialSearchExcerpt(extracted, "tax card", "action"),
    instruction,
  );
  assert.equal(officialSearchExcerpt([definition], "tax card", "action"), null);
});

void test("named non-tax authorities cannot inherit an old tax topic in any language", () => {
  for (const question of [
    "where can i get my kela card and how can i get it",
    "Miten saan Kela-kortin?",
    "Hur får jag mitt FPA-kort?",
    "Как получить карту Кела?",
    "How do I apply to Migri?",
    "How can the police help?",
  ]) {
    assert.equal(
      mightNeedOfficialSearch([
        { role: "user", content: "How do I get a tax card?" },
        { role: "assistant", content: "Official guidance" },
        { role: "user", content: question },
      ]),
      false,
    );
  }
});

void test("a location follow-up after Kela does not revive the earlier tax topic", () => {
  assert.equal(
    mightNeedOfficialSearch([
      { role: "user", content: "tax card" },
      { role: "user", content: "Kela card" },
      { role: "user", content: "Jyväskylä" },
    ]),
    false,
  );
  assert.equal(
    mightNeedOfficialSearch([
      { role: "user", content: "Kela card" },
      { role: "user", content: "How do I change my tax card?" },
    ]),
    true,
  );
});
