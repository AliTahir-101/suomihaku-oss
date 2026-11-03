import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { privacySections } from "../../src/lib/privacy-notice";
import { themeBootstrap } from "../../src/lib/theme";

void test("public privacy notice is translated, resolved and keeps weather permission beside its legal basis", () => {
  for (const locale of ["en", "fi", "sv", "ru"]) {
    const messages =
      locale === "en"
        ? null
        : JSON.parse(readFileSync(`src/lib/messages/${locale}.json`, "utf8"));
    for (const section of privacySections)
      for (const source of [section.title, ...section.paragraphs]) {
        const text = messages ? messages[source] : source;
        assert.ok(text, `${locale}: ${source}`);
        assert.doesNotMatch(
          text,
          /TODO|Enginemailer|Brave|Firecrawl|SearXNG|Hetzner|\u2013|\u2014|admin/i,
        );
      }
  }
  const weather = privacySections[0].paragraphs[2];
  assert.match(weather, /6\(1\)\(f\)/);
  assert.match(weather, /browser's location settings/);
  assert.doesNotMatch(privacySections[4].paragraphs[1], /location/);
});

void test("language cookie has no remaining application reader or writer", () => {
  for (const file of [
    "src/components/signin-form.tsx",
    "src/components/navigation.tsx",
    "src/app/api/auth/[...nextauth]/route.ts",
  ])
    assert.doesNotMatch(
      readFileSync(file, "utf8"),
      /suomihaku-language|document\.cookie/,
    );
});

void test("early theme reads persistent preference without writing, tolerates invalid or blocked storage", () => {
  for (const value of ["light", "dark", "invalid", null]) {
    const document = { documentElement: { dataset: { theme: "system" } } };
    const writes: string[] = [];
    runInNewContext(themeBootstrap, {
      document,
      localStorage: {
        getItem: () => value,
        setItem: () => writes.push("set"),
        removeItem: () => writes.push("remove"),
      },
    });
    assert.deepEqual(writes, []);
    assert.equal(
      document.documentElement.dataset.theme,
      value === "light" || value === "dark" ? value : "system",
    );
  }
  const document = { documentElement: { dataset: { theme: "system" } } };
  runInNewContext(themeBootstrap, {
    document,
    get localStorage() {
      throw Error("blocked");
    },
  });
  assert.equal(document.documentElement.dataset.theme, "system");
});
