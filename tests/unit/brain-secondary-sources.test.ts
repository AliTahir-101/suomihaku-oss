import test from "node:test";
import assert from "node:assert/strict";
import {
  approvedUrl,
  officialUrl,
  readableUrl,
  officialHits,
  sourcePolicy,
} from "../../src/lib/brain/web-policy";
import { runWebSearch } from "../../src/lib/brain/web-search";
import { fetchOfficialPage } from "../../src/workers/brain-fetch";
import { safeSource } from "../../src/lib/brain/chat-sources";
void test("secondary source authority, namespace and fetch rights stay separate", async () => {
  for (const lang of ["en", "fi", "sv", "ru"]) {
    const url = `https://${lang}.wikipedia.org/wiki/Finland`;
    assert.equal(sourcePolicy(url).kind, "encyclopedia");
    assert.equal(sourcePolicy(url).mode, "adapt");
    assert.ok(safeSource(url));
    assert.throws(() => officialUrl(url));
    assert.equal(readableUrl(url).href, url);
    for (const path of [
      "/w/index.php",
      "/wiki/Special:Random",
      "/wiki/User%3ATest",
      "/wiki/Test?x=y",
    ]) {
      assert.throws(() => approvedUrl(`https://${lang}.wikipedia.org${path}`));
    }
  }
  for (const url of [
    "https://yle.fi/a/74-123",
    "https://www.redcross.fi/get-help/",
  ]) {
    assert.equal(sourcePolicy(url).mode, "link");
    assert.ok(safeSource(url));
    await assert.rejects(
      fetchOfficialPage(url, new AbortController().signal, async () => {
        throw Error("NETWORK_MUST_NOT_RUN");
      }),
      /WEB_SOURCE_LINK_ONLY/,
    );
  }
  for (const url of [
    "https://yle.fi.evil.example/a",
    "https://127.0.0.1/wiki/Test",
    "https://en.wikipedia.org@evil.example/a",
    "http://en.wikipedia.org/wiki/Test",
  ]) {
    assert.throws(() => approvedUrl(url));
  }
});
void test("secondary links consume no browser reads; official cross-check remains bounded", async () => {
  let reads = 0,
    searches = 0;
  const result = await runWebSearch(
    {
      route: "web",
      query: "Finland culture",
      terms: ["Finland", "culture"],
      action: false,
      background: true,
      statisticsQuestion: "",
    },
    new AbortController().signal,
    {
      reserve: async () => {},
      search: async () => {
        searches++;
        return {
          web: {
            results: [
              { url: "https://yle.fi/a/74-123", title: "Finland culture" },
              {
                url: "https://en.wikipedia.org/wiki/Finland",
                title: "Finland culture",
              },
            ],
          },
        };
      },
      read: async (url) => {
        reads++;
        assert.ok(!url.includes("yle.fi"));
        return {
          url,
          html: "<main><p>Finland culture includes a longstanding tradition of sauna bathing.</p></main>",
          retrievedAt: "2026-10-17",
        };
      },
    },
  );
  assert.equal(reads, 1);
  assert.equal(searches, 2);
  assert.ok(result.some((r) => r.url.includes("yle.fi") && r.quote === null));
  const raw = {
    web: {
      results: [{ url: "https://yle.fi/a/74-123", title: "Finland culture" }],
    },
  };
  assert.equal(officialHits(raw).length, 0);
  assert.equal(officialHits(raw, true).length, 1);
});
