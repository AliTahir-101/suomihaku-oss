import test from "node:test";
import assert from "node:assert/strict";
import { robotsPolicy } from "../../src/lib/brain/web-robots";
import { fetchOfficialPage } from "../../src/workers/brain-fetch";
void test("delay is scheduling information, not a denial", () => {
  assert.deepEqual(
    robotsPolicy(
      "User-agent: *\nDisallow: /en/search/\nCrawl-delay: 5",
      "/en/identity-card",
    ),
    { allowed: true, delayMs: 5000 },
  );
  assert.equal(
    robotsPolicy(
      "User-agent: *\nDisallow: /en/search/\nCrawl-delay: 5",
      "/en/search/",
    ).allowed,
    false,
  );
  assert.equal(
    robotsPolicy("User-agent: *\nCrawl-delay: invalid", "/").allowed,
    false,
  );
  assert.equal(
    robotsPolicy(
      "User-agent: OtherBot\nCrawl-delay: 99\nUser-agent: *\nAllow: /",
      "/",
    ).delayMs,
    0,
  );
});
void test("page request waits for scheduler; missing scheduler never bypasses delay", async () => {
  let paced = false;
  const fetcher = (async (input) => {
    if (String(input).endsWith("robots.txt"))
      return new Response("User-agent: *\nCrawl-delay: 5");
    assert.ok(paced);
    return new Response("<main>OK</main>", {
      headers: { "content-type": "text/html" },
    });
  }) as typeof fetch;
  await assert.rejects(
    fetchOfficialPage(
      "https://poliisi.fi/en/identity-card",
      new AbortController().signal,
      fetcher,
    ),
    /SCHEDULER_REQUIRED/,
  );
  await fetchOfficialPage(
    "https://poliisi.fi/en/identity-card",
    new AbortController().signal,
    fetcher,
    async (origin, delay) => {
      assert.equal(origin, "https://poliisi.fi");
      assert.equal(delay, 5000);
      paced = true;
    },
  );
});

void test("specific robots group and longest allow rule win", () => {
  assert.equal(
    robotsPolicy(
      "User-agent: *\nDisallow: /\nUser-agent: SuomihakuBot\nDisallow: /private\nAllow: /private/public",
      "/private/public",
    ).allowed,
    true,
  );
  assert.equal(
    robotsPolicy("User-agent: *\nDisallow: /search$", "/searching").allowed,
    true,
  );
});
