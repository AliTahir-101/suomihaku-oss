import { test } from "node:test";
import assert from "node:assert/strict";
import {
  privacyAuthFixture,
  privacyAuthEnvironment,
} from "../fixtures/privacy-auth";
import { emailCopy } from "../../src/lib/email-copy";

void test("real auth route and captured email follow submitted URL locale without a language cookie", async () => {
  const previous = { ...process.env };
  Object.assign(process.env, privacyAuthEnvironment);
  try {
    const fixture = await privacyAuthFixture();
    for (const [submitted, accept, expected] of [
      ["fi", "en", "fi"],
      ["en", "fi", "en"],
      ["sv", "en", "sv"],
      ["ru", "en", "ru"],
      ["invalid", "sv-FI", "sv"],
      ["invalid", "zz", "en"],
      ["", "", "en"],
    ] as const) {
      const csrf = await fixture.handleRequest(
        "http://localhost:3184/api/auth/csrf",
      );
      assert.equal(csrf.status, 200);
      const { csrfToken } = (await csrf.json()) as { csrfToken: string };
      const cookies = csrf.headers
        .getSetCookie()
        .map((c) => c.split(";")[0])
        .join("; ");
      const response = await fixture.handleRequest(
        "http://localhost:3184/api/auth/signin/email",
        {
          method: "POST",
          headers: {
            origin: "http://localhost:3184",
            cookie: cookies + "; suomihaku-language=ru",
            "accept-language": accept,
            "content-type": "application/x-www-form-urlencoded",
            "x-auth-return-redirect": "1",
          },
          body: new URLSearchParams({
            email: "privacy@example.test",
            locale: submitted,
            csrfToken,
            callbackUrl: `http://localhost:3184/${expected}/dashboard`,
          }).toString(),
        },
      );
      assert.equal(response.status, 200);
      assert.doesNotMatch(
        csrf.headers.getSetCookie().join("\n") +
          response.headers.getSetCookie().join("\n"),
        /suomihaku-language/,
      );
      const mail = fixture.captured.at(-1)!;
      assert.equal(new URL(mail.link).pathname, `/${expected}/signin/confirm`);
      assert.equal(mail.subject, emailCopy[expected].subject);
      const template = fixture.magicLinkTemplate(mail.link);
      assert.match(template.html, new RegExp(`lang="${expected}"`));
      assert.ok(template.text.includes(emailCopy[expected].expiry));
    }
    assert.equal(fixture.captured.length, 7);
  } finally {
    for (const key of Object.keys(privacyAuthEnvironment)) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  }
});
