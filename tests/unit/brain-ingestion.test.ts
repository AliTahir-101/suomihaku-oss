import assert from "node:assert/strict";
import test from "node:test";
import { gzipSync } from "node:zlib";
import {
  decodeSitemap,
  SITEMAP_BYTES,
  parseSitemap,
} from "../../src/lib/brain/ingestion/sitemap";
import {
  ingestUrl,
  sourceFor,
  lastmod,
  MAX_BROWSER_MS,
} from "../../src/lib/brain/ingestion/policy";
import {
  publicAddress,
  checkRobots,
} from "../../src/lib/brain/ingestion/fetch";
import { prepareSavedPage } from "../../src/lib/brain/web-cache-policy";
import { ingestionCopy } from "../../src/lib/brain/ingestion/copy";
import { cloudflareBrowserRead } from "../../src/lib/brain/web-browser";
const kela = sourceFor("kela");
void test("sitemap regression: both namespace schemes, namespace-less, prefixed, XML entities and extensions", () => {
  for (const ns of [
    "http://www.sitemaps.org/schemas/sitemap/0.9",
    "https://www.sitemaps.org/schemas/sitemap/0.9",
    "",
  ]) {
    const result = parseSitemap(
      `<urlset ${ns ? `xmlns="${ns}"` : ""} xmlns:image="http://example.com/image"><url><loc>https://www.kela.fi/kela-card</loc><lastmod>2026-10-18</lastmod><image:image><image:loc>https://images.example.com/wrong.jpg</image:loc></image:image></url></urlset>`,
    );
    assert.equal(result.kind, "page");
    assert.equal(result.entries.length, 1);
    assert.equal(
      result.entries[0].lastmod?.toISOString(),
      "2026-10-18T00:00:00.000Z",
    );
  }
  assert.equal(
    parseSitemap(
      '<sm:sitemapindex xmlns:sm="https://www.sitemaps.org/schemas/sitemap/0.9"><sm:sitemap><sm:loc>https://kela.fi/sitemap.xml?p=1&amp;q=2</sm:loc></sm:sitemap></sm:sitemapindex>',
    ).entries[0].url,
    "https://kela.fi/sitemap.xml?p=1&q=2",
  );
});
void test("sitemap rejects malformed XML, external entities, deep trees, wrong namespaces and gzip bombs", () => {
  for (const xml of [
    "<html>not sitemap</html>",
    '<!DOCTYPE urlset [<!ENTITY x SYSTEM "file:///secret">]><urlset/>',
    "<urlset><url></urlset>",
    '<urlset xmlns="https://evil.example"/>',
    '<urlset><url xmlns="https://evil.example"><loc>https://www.kela.fi/a</loc></url></urlset>',
    "<urlset>" + "<url>".repeat(25) + "</url>".repeat(25) + "</urlset>",
  ])
    assert.throws(() => parseSitemap(xml));
  const xml =
    "<urlset><url><loc>https://www.kela.fi/kela-card</loc></url></urlset>";
  assert.equal(decodeSitemap(gzipSync(gzipSync(xml))), xml);
  assert.throws(() => decodeSitemap(gzipSync(" ".repeat(2_000_001))), /SITEMAP_SIZE/);
  assert.throws(() => decodeSitemap(gzipSync(xml).subarray(0, 12)));
});
void test("source scope preserves Liferay sitemap queries and blocks arbitrary pages, hosts and private addresses", () => {
  assert.equal(
    ingestUrl("https://kela.fi/sitemap.xml?p_l_id=123", kela, "sitemap"),
    "https://kela.fi/sitemap.xml?p_l_id=123",
  );
  for (const u of [
    "https://www.kela.fi/kela-card?x=1",
    "https://oma.kela.fi/",
    "https://asiointi.kela.fi/",
    "https://www.kela.fi/login",
    "https://www.kela.fi/auth/start",
    "https://evil.example/kela-card",
    "https://www.kela.fi@127.0.0.1/",
    "http://www.kela.fi/a",
    "https://www.kela.fi/%2e%2e/private",
  ])
    assert.throws(() => ingestUrl(u, kela, "page"));
  // Public guidance about an authenticated service is still public content.
  assert.equal(
    ingestUrl(
      "https://www.kela.fi/omakela-applications-and-decisions",
      kela,
      "page",
    ),
    "https://www.kela.fi/omakela-applications-and-decisions",
  );
  for (const ip of [
    "127.0.0.1",
    "10.1.1.1",
    "169.254.1.2",
    "192.168.1.1",
    "::1",
    "::ffff:127.0.0.1",
    "fc00::1",
  ])
    assert.equal(publicAddress(ip), false);
  assert.ok(publicAddress("104.18.10.1"));
  assert.equal(lastmod("not a date"), null);
  assert.equal(lastmod("2026-02-30"), null);
  assert.throws(() =>
    checkRobots(
      "User-agent: *\nDisallow: /private",
      "https://www.kela.fi/private",
    ),
  );
  assert.throws(() =>
    checkRobots(
      "User-agent: *\nCrawl-delay: 30",
      "https://www.kela.fi/kela-card",
    ),
  );
  assert.equal(MAX_BROWSER_MS, 28800000);
});
void test("four-language page extraction preserves text, stable hashes and source language; rejects partial oversize content", () => {
  for (const [language, content] of Object.entries({
    en: "Official guidance explains the application process and which documents are needed. Read the full instructions carefully before applying. Contact the published service when your circumstances are unclear.",
    fi: "Viralliset ohjeet kuvaavat hakemuksen tekemistä ja tarvittavia asiakirjoja. Lue kaikki ohjeet huolellisesti ennen hakemista. Ota tarvittaessa yhteyttä julkaistuun palveluun ja tarkista tilanteeseesi liittyvät ehdot.",
    sv: "De officiella anvisningarna beskriver ansökan och vilka dokument som behövs. Läs alla anvisningar noggrant innan du ansöker. Kontakta den angivna tjänsten och kontrollera villkoren för din situation.",
    ru: "Официальные инструкции описывают процесс подачи заявления и необходимые документы. Внимательно прочитайте все инструкции перед подачей заявления. При необходимости обратитесь в указанную службу и уточните условия.",
  })) {
    const page = {
      url: "https://www.kela.fi/kela-card",
      retrievedAt: "2026-10-19T00:00:00Z",
      html: `<html lang="${language}"><main><h1>Guide</h1><p>${content}</p></main></html>`,
    };
    const first = prepareSavedPage(page),
      second = prepareSavedPage(page);
    assert.equal(first.language, language);
    assert.equal(first.fingerprint, second.fingerprint);
    assert.ok(first.chunks.some((c) => c.includes(content)));
    assert.ok(ingestionCopy[language as keyof typeof ingestionCopy].note);
  }
  const long = prepareSavedPage({
    url: "https://www.kela.fi/kela-card",
    retrievedAt: "2026-10-19",
    html: "<main><p>" + "word ".repeat(700) + "</p></main>",
  });
  assert.ok(long.chunks.length > 1);
});
void test("browser usage is reported to durable settlement even on provider errors; absent headers stay unknown", async () => {
  for (const [header, status, expected] of [
    ["1200", 200, 1200],
    [null, 200, null],
    ["900", 429, 900],
  ] as const) {
    let used: number | null | undefined;
    let calls = 0;
    const fake = (async () => {
      calls++;
      if (calls === 1) return new Response("");
      if (calls === 2)
        return new Response("<main>static</main>", {
          headers: { "content-type": "text/html" },
        });
      return Response.json(
        {
          success: true,
          result: "<main>rendered</main>",
          meta: { finalUrl: "https://www.kela.fi/kela-card", status: 200 },
        },
        { status, headers: header ? { "X-Browser-Ms-Used": header } : {} },
      );
    }) as typeof fetch;
    const work = cloudflareBrowserRead(
      "https://www.kela.fi/kela-card",
      "a".repeat(32),
      "fixture",
      new AbortController().signal,
      async () => async (ms) => {
        used = ms;
      },
      fake,
    );
    if (status === 200) await work;
    else await assert.rejects(work);
    assert.equal(used, expected);
  }
});

void test("ingestion extracts guidance from a large template but retains the bounded HTML ceiling", () => {
  const html =
    '<html lang="sv"><nav>' +
    "navigation ".repeat(75000) +
    "</nav><main><h1>Guide</h1><p>" +
    "Läs anvisningarna noggrant och kontrollera alla dokument innan du skickar ansökan. ".repeat(
      3,
    ) +
    "</p></main></html>";
  const saved = prepareSavedPage({
    url: "https://www.kela.fi/kela-card",
    html,
    retrievedAt: "2026-10-19T00:00:00Z",
  });
  assert.equal(saved.language, "sv");
  assert.equal(saved.chunks.length, 1);
  assert.ok(!saved.chunks[0].includes("navigation"));
  assert.throws(
    () =>
      prepareSavedPage({
        url: "https://www.kela.fi/kela-card",
        html: " ".repeat(2_000_001),
        retrievedAt: "2026-10-19T00:00:00Z",
      }),
    /WEB_BYTES/,
  );
});
void test("saved source language preserves complete tags instead of confusing Sami with Samoan", () => {
  for (const language of ["smn", "sms", "sv-FI", "ru", "en-GB"]) {
    const p = prepareSavedPage({
      url: "https://www.kela.fi/kela-card",
      retrievedAt: "2026-10-19T00:00:00Z",
      html: `<html lang="${language}"><main><p>${"Published guidance must retain its original language and source attribution. ".repeat(3)}</p></main></html>`,
    });
    assert.equal(p.language, language.toLowerCase());
  }
});

void test("large sitemap discovery has a separate bounded allowance from page content", () => {
  const xml =
    "<urlset>" +
    Array.from(
      { length: 12000 },
      (_, i) =>
        "<url><loc>https://www.kela.fi/" +
        i +
        "</loc><!--" +
        "x".repeat(140) +
        "--></url>",
    ).join("") +
    "</urlset>";
  assert.ok(Buffer.byteLength(xml) > 2_000_000);
  const zipped = gzipSync(xml);
  assert.throws(() => decodeSitemap(zipped));
  assert.equal(
    parseSitemap(decodeSitemap(zipped, SITEMAP_BYTES)).entries.length,
    12000,
  );
  assert.throws(() =>
    decodeSitemap(gzipSync(" ".repeat(SITEMAP_BYTES + 1)), SITEMAP_BYTES),
  );
  assert.throws(() =>
    parseSitemap(
      "<urlset>" +
        "<url><loc>https://www.kela.fi/x</loc></url>".repeat(50001) +
        "</urlset>",
    ),
  );
});
