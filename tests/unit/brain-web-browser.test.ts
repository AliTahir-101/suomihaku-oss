import assert from "node:assert/strict";
import test from "node:test";
import { cloudflareBrowserRead } from "../../src/lib/brain/web-browser";
const url = "https://www.kela.fi/kela-card";
void test("browser reserves before call and never forwards token to source; blocks subresources", async () => {
  let reserved = false;
  let calls = 0;
  const fake = (async (input, init) => {
    calls++;
    const target = String(input);
    if (target.endsWith("/robots.txt"))
      return new Response("User-agent: *\nAllow: /");
    if (target === url) {
      assert.equal(
        init?.headers && (init.headers as Record<string, string>).Authorization,
        undefined,
      );
      return new Response(
        "<main><p>Apply for your Kela card using the application.</p></main>",
        { headers: { "content-type": "text/html" } },
      );
    }
    assert.ok(reserved);
    const body = JSON.parse(String(init?.body));
    assert.deepEqual(body.allowResourceTypes, [
      "document",
      "script",
      "stylesheet",
    ]);
    assert.equal(body.gotoOptions.timeout, 15000);
    assert.equal(body.gotoOptions.waitUntil, "networkidle2");
    assert.equal(body.setJavaScriptEnabled, true);
    const permitted = (u: string) =>
      body.allowRequestPattern.some((p: string) => new RegExp(p).test(u));
    assert.ok(permitted("https://www.kela.fi/assets/app.js"));
    assert.ok(!permitted("https://evil.example/app.js"));
    assert.ok(!permitted("https://www.kela.fi/api/private"));
    assert.ok(!permitted("http://127.0.0.1/app.js"));
    assert.equal(
      new RegExp(body.allowRequestPattern[0]).test(url + "/login"),
      false,
    );
    return Response.json({
      success: true,
      result: "<main>Verified page</main>",
      meta: { finalUrl: url, status: 200 },
    });
  }) as typeof fetch;
  const p = await cloudflareBrowserRead(
    url,
    "a".repeat(32),
    "fixture",
    new AbortController().signal,
    async () => {
      reserved = true;
    },
    fake,
  );
  assert.equal(p.url, url);
  assert.equal(calls, 3);
});
void test("unapproved domain makes no network or budget call", async () => {
  await assert.rejects(
    cloudflareBrowserRead(
      "https://evil.example/",
      "a".repeat(32),
      "fixture",
      new AbortController().signal,
      async () => {
        throw Error("unexpected");
      },
      async () => {
        throw Error("unexpected");
      },
    ),
  );
});
void test("budget denial prevents browser call", async () => {
  let calls = 0;
  const fake = (async () => {
    calls++;
    return calls === 1
      ? new Response("")
      : new Response("<main>text</main>", {
          headers: { "content-type": "text/html" },
        });
  }) as typeof fetch;
  await assert.rejects(
    cloudflareBrowserRead(
      url,
      "a".repeat(32),
      "fixture",
      new AbortController().signal,
      async () => {
        throw Error("budget");
      },
      fake,
    ),
    /budget/,
  );
  assert.equal(calls, 2);
});
