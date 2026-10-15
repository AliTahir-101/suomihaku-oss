import test from "node:test";
import assert from "node:assert/strict";
import { magicLinkTemplate } from "../../src/lib/email-template";
import { deliverEmail } from "../../src/lib/enginemailer";
void test("branded email contains one-use guidance, fallback, and escaped links", () => {
  const template = magicLinkTemplate(
    "https://suomihaku.fi/en/signin/confirm#token=test&email=a@example.test",
  );
  assert.match(template.html, /noreply@suomihaku.fi/);
  assert.match(template.html, /15 minutes/);
  assert.match(template.html, /&amp;email/);
  assert.match(template.text, /works once/);
  assert.doesNotMatch(template.html, /<script|<img/i);
  assert.throws(() => magicLinkTemplate("javascript:alert(1)"));
});
void test("Enginemailer payload uses Suomihaku sender and rejects logical failures", async () => {
  const input = {
    key: "synthetic-test-key",
    sender: "noreply@suomihaku.fi",
    to: "test@example.test",
    subject: "Test",
    html: "<p>Test</p>",
  };
  await deliverEmail(input, async (url, init) => {
    assert.equal(
      String(url),
      "https://api.enginemailer.com/RESTAPI/V2/Submission/SendEmail",
    );
    const payload = JSON.parse(String(init?.body)) as Record<string, string>;
    assert.equal(payload.SenderEmail, input.sender);
    assert.equal(payload.SenderName, "Suomihaku");
    assert.equal(init?.redirect, "manual");
    return Response.json({ Result: { StatusCode: "200" } });
  });
  await assert.rejects(
    deliverEmail(input, async () =>
      Response.json({ Result: { StatusCode: "500" } }),
    ),
  );
  await assert.rejects(
    deliverEmail(input, async () => new Response("", { status: 500 })),
  );
  await assert.rejects(
    deliverEmail(input, async () => new Response(" ".repeat(65537))),
  );
});
