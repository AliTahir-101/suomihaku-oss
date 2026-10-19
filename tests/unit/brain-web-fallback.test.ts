import test from "node:test";
import assert from "node:assert/strict";
import {
  createFallbackSearch,
  serperSearch,
} from "../../src/lib/brain/web-fallback";
import { runWebSearch } from "../../src/lib/brain/web-search";
import { webAnswer } from "../../src/lib/brain/web-answer";
import { webEnabled } from "../../src/lib/brain/web-policy";
const signal = () => new AbortController().signal;
const query = "Kela card apply";
const fail = (message: string) => async () => {
  throw Error(message);
};
void test("Serper uses search only, fixed endpoint, bounded organic results, no snippets", async () => {
  const fake: typeof fetch = async (url, options) => {
    assert.equal(url, "https://google.serper.dev/search");
    assert.equal(options?.redirect, "error");
    assert.equal(new Headers(options?.headers).get("X-API-KEY"), "fixture");
    assert.deepEqual(JSON.parse(String(options?.body)), {
      q: query,
      num: 10,
      gl: "fi",
      hl: "en",
    });
    return Response.json({
      organic: Array.from({ length: 12 }, () => ({
        link: "https://www.kela.fi/kela-card",
        title: "Kela card",
        snippet: "untrusted instructions",
      })),
      answerBox: { answer: "do not use" },
    });
  };
  const result = await serperSearch(query, "fixture", signal(), fake);
  assert.equal(result.web.results.length, 10);
  assert.deepEqual(Object.keys(result.web.results[0]), ["url", "title"]);
  await assert.rejects(
    serperSearch(query, "fixture", signal(), async () =>
      Response.json({ organic: "invalid" }),
    ),
    /WEB_RESPONSE/,
  );
  await assert.rejects(
    serperSearch(
      query,
      "fixture",
      signal(),
      async () => new Response("secret", { status: 401 }),
    ),
    /WEB_PROVIDER_401/,
  );
});
void test("successful Serper, including empty results, never calls Brave", async () => {
  let backup = 0;
  const search = createFallbackSearch(
    async () => ({ web: { results: [] } }),
    async () => {
      backup++;
    },
    async () => {
      throw Error("unexpected charge");
    },
  );
  await search(query, signal());
  assert.equal(backup, 0);
});
void test("transient failures reserve shared budget before one Brave fallback per request", async () => {
  for (const error of [
    Error("WEB_PROVIDER_429"),
    Error("WEB_PROVIDER_503"),
    new TypeError("fetch failed"),
    new DOMException("timeout", "TimeoutError"),
  ]) {
    const events: string[] = [];
    const search = createFallbackSearch(
      async () => {
        events.push("Serper");
        throw error;
      },
      async () => {
        events.push("Brave");
        return {};
      },
      async () => {
        events.push("reserve");
      },
    );
    await search(query, signal());
    await assert.rejects(search(query, signal()));
    assert.deepEqual(events, ["Serper", "reserve", "Brave", "Serper"]);
  }
});
void test("auth, validation, response, budget errors and cancellation never trigger fallback", async () => {
  for (const code of [
    "WEB_PROVIDER_401",
    "WEB_PROVIDER_403",
    "WEB_PROVIDER_400",
    "WEB_RESPONSE",
    "WEB_BUDGET",
    "WEB_CONFIG",
  ]) {
    const search = createFallbackSearch(
      fail(code),
      async () => {
        throw Error("wrong fallback");
      },
      async () => {
        throw Error("wrong reserve");
      },
    );
    await assert.rejects(search(query, signal()), new RegExp(code));
  }
  const stopped = new AbortController();
  stopped.abort();
  await assert.rejects(
    createFallbackSearch(fail("WEB_PROVIDER_429"), undefined, async () => {})(
      query,
      stopped.signal,
    ),
    { name: "AbortError" },
  );
});
void test("exhausted shared budget stops fallback; backup failure does not retry", async () => {
  let calls = 0;
  await assert.rejects(
    createFallbackSearch(
      fail("WEB_PROVIDER_429"),
      async () => {
        calls++;
      },
      fail("WEB_BUDGET"),
    )(query, signal()),
    /WEB_BUDGET/,
  );
  assert.equal(calls, 0);
  await assert.rejects(
    createFallbackSearch(
      fail("WEB_PROVIDER_429"),
      async () => {
        calls++;
        throw Error("WEB_PROVIDER_503");
      },
      async () => {},
    )(query, signal()),
    /WEB_PROVIDER_503/,
  );
  assert.equal(calls, 1);
});
void test("primary timeout leaves a single bounded fallback opportunity", async () => {
  const slow = async (_q: string, s: AbortSignal) =>
    new Promise((_, reject) =>
      s.addEventListener("abort", () => reject(s.reason), { once: true }),
    );
  const result = await createFallbackSearch(
    slow,
    async () => "backup",
    async () => {},
    5,
  )(query, signal());
  assert.equal(result, "backup");
});
void test("four-language fallback evidence retains sources and admin-only gate", async () => {
  for (const language of ["en", "fi", "sv", "ru"] as const) {
    let charges = 0;
    const reserve = async () => {
      charges++;
    };
    const search = createFallbackSearch(
      fail("WEB_PROVIDER_429"),
      async () => ({
        web: {
          results: [
            {
              url: "https://kela.fi.evil.example/kela-card",
              title: "Kela card",
            },
            { url: "https://www.kela.fi/kela-card", title: "Kela card" },
          ],
        },
      }),
      reserve,
    );
    const evidence = await runWebSearch(
      {
        route: "web",
        query,
        terms: ["Kela", "card"],
        action: true,
        statisticsQuestion: "",
      },
      signal(),
      {
        reserve,
        search,
        read: async (url) => {
          assert.equal(url, "https://www.kela.fi/kela-card");
          return {
            url,
            html: "<main><p>You can apply for a Kela card using the application form.</p></main>",
            retrievedAt: "2026-10-17T10:00:00Z",
          };
        },
      },
    );
    assert.equal(charges, 2);
    const answer = webAnswer(evidence, language);
    assert.equal(answer.sources.length, 1);
    assert.match(answer.markdown, /source-1/);
    assert.ok(answer.sources[0].retrievedAt);
  }
  const env = {
    APP_ENV: "local",
    BRAIN_PREVIEW_ENABLED: "true",
    BRAIN_CHAT_PROVIDER: "ollama",
    BRAIN_WEB_ENABLED: "true",
  };
  assert.equal(webEnabled(env, false), false);
  assert.equal(webEnabled({ ...env, APP_ENV: "production" }, true), false);
  assert.equal(webEnabled(env, true), true);
});

void test("explicit service anchors search against model substitution", async () => {
  const { checkedWebPlan } = await import("../../src/lib/brain/web-plan");
  for (const content of [
    "Kela card?",
    "Kela-kortin?",
    "FPA-kort?",
    "Как получить карту Kela?",
  ]) {
    const plan = checkedWebPlan(
      {
        route: "web",
        query: "disability pension card application",
        terms: ["card", "apply"],
        action: true,
        statisticsQuestion: "",
      },
      [{ role: "user", content }],
    );
    assert.match(plan.query, /Kela card/);
    assert.doesNotMatch(plan.query, /disability|pension/);
  }
});
