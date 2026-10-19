import test from "node:test";
import assert from "node:assert/strict";
import {
  prepareSavedPage,
  savedHtml,
  savedFresh,
  savedUsable,
  cachePermitted,
} from "../../src/lib/brain/web-cache-policy";
const text =
  "The Kela card is a health insurance card. You can find official guidance about the card on the public Kela website. Read the full instructions and check which conditions apply to your situation.";
const page = {
  url: "https://www.kela.fi/kela-card",
  html: `<html lang="en"><main><h1>Kela card</h1><p>${text}</p></main></html>`,
  retrievedAt: "2026-10-18",
};
void test("source chunks preserve text, language, stable fingerprint and safe reconstruction", () => {
  const p = prepareSavedPage(page);
  assert.equal(p.language, "en");
  assert.ok(p.chunks[0].includes(text));
  assert.equal(
    p.fingerprint,
    prepareSavedPage({ ...page, retrievedAt: "2026-10-19" }).fingerprint,
  );
  assert.notEqual(
    p.fingerprint,
    prepareSavedPage({
      ...page,
      html: page.html.replace("insurance", "reimbursement"),
    }).fingerprint,
  );
  assert.ok(
    savedHtml([{ heading: "<script>", text: "<img src=x>" }]).includes(
      "&lt;script&gt;",
    ),
  );
});
void test("challenge, truncated text and unapproved reuse never become searchable evidence", () => {
  for (const html of [
    "<main><p>Just a moment, verify you are human.</p></main>",
    page.html.replace(text, text + " ..."),
  ])
    assert.throws(() => prepareSavedPage({ ...page, html }), /INCOMPLETE/);
  for (const url of [
    "https://yle.fi/a/123",
    "https://poliisi.fi/en/identity-card",
    "https://evil.example/test",
  ])
    assert.equal(cachePermitted(url), false);
});
void test("freshness and maximum stale window use successful checks, not failed retries", () => {
  const now = Date.parse("2026-10-18T12:00:00Z");
  assert.equal(savedFresh(new Date(now - 25 * 3600000), true, now), false);
  assert.equal(savedFresh(new Date(now - 23 * 3600000), true, now), true);
  assert.equal(savedUsable(new Date(now - 8 * 86400000), now), false);
});
