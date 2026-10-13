import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { preferredLocale, translator } from "../../src/lib/translate";
import { locales, copy } from "../../src/lib/i18n";
import { publicPages, pageMetadata } from "../../src/lib/site-metadata";
import { demographicLayers } from "../../src/lib/statistics/demographics";
import { namedLanguages } from "../../src/lib/statistics/languages";
import { growthLabels } from "../../src/lib/statistics/dashboard";
import sitemap from "../../src/app/sitemap";
const catalogs = ["fi", "sv", "ru"].map(
  (locale) =>
    JSON.parse(
      fs.readFileSync(`src/lib/messages/${locale}.json`, "utf8"),
    ) as Record<string, string>,
);
void test("saved language wins; browser preferences respect weights and regional tags", () => {
  assert.equal(preferredLocale("sv", "fi-FI,ru;q=0.8"), "sv");
  assert.equal(preferredLocale(undefined, "de,ru-RU;q=0.9,fi;q=0.7"), "ru");
  assert.equal(preferredLocale("bad", "sv-FI;q=0.7,en;q=0.2"), "sv");
  assert.equal(
    preferredLocale(undefined, "ru;q=0,fi;q=bad,sv;q=2,en;q=0.1"),
    "en",
  );
  assert.equal(preferredLocale(undefined, "FI-fi"), "fi");
  assert.equal(preferredLocale(undefined, "de,*;q=0.5"), "en");
});
void test("translation fallback is safe and interpolation preserves values", () => {
  assert.equal(translator("en")("A {count}", { count: 58 }), "A 58");
  assert.equal(
    translator("fi")("Unknown source title"),
    "Unknown source title",
  );
  assert.equal(translator("fi")("constructor"), "constructor");
  assert.match(
    translator("ru")("Unavailable country values excluded: {count}.", {
      count: 58,
    }),
    /58/,
  );
});
void test("catalogues have matching nonempty keys and preserve placeholders", () => {
  const keys = Object.keys(catalogs[0]).sort();
  for (const catalog of catalogs) {
    assert.deepEqual(Object.keys(catalog).sort(), keys);
    for (const [key, value] of Object.entries(catalog)) {
      assert.ok(value.trim(), key);
      assert.deepEqual(
        value.match(/\{\w+\}/g)?.sort() ?? [],
        key.match(/\{\w+\}/g)?.sort() ?? [],
        key,
      );
    }
  }
});
void test("all literal interface messages, shared copy, metadata and chart options have translations", () => {
  const messages = new Set<string>();
  function walk(dir: string) {
    for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, item.name);
      if (item.isDirectory()) walk(file);
      else if (/\.tsx?$/.test(file)) {
        const source = ts.createSourceFile(
          file,
          fs.readFileSync(file, "utf8"),
          ts.ScriptTarget.Latest,
          true,
          file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
        );
        function visit(n: ts.Node) {
          assert.ok(
            !ts.isJsxText(n) || !/[a-z]{2}/i.test(n.text),
            `Untranslated JSX in ${file}`,
          );
          if (
            ts.isCallExpression(n) &&
            n.expression.getText(source) === "tr" &&
            n.arguments[0] &&
            ts.isStringLiteral(n.arguments[0])
          )
            messages.add(n.arguments[0].text);
          ts.forEachChild(n, visit);
        }
        visit(source);
      }
    }
  }
  walk("src/components");
  walk("src/app");
  function strings(value: unknown) {
    if (typeof value === "string") messages.add(value);
    else if (value && typeof value === "object")
      Object.entries(value)
        .filter(([key]) => key !== "className")
        .forEach(([, v]) => strings(v));
  }
  const { brand, translation, ...activeCopy } = copy;
  void brand;
  void translation;
  strings(activeCopy);
  strings(publicPages);
  demographicLayers.forEach((x) => messages.add(x.label));
  namedLanguages.forEach((x) => messages.add(x.label));
  growthLabels.forEach((x) => messages.add(x));
  const proper = new Set(["Suomi.fi", "CC BY 4.0", "contributor@example.test"]);
  for (const catalog of catalogs)
    assert.deepEqual(
      [...messages].filter(
        (key) => !proper.has(key) && !Object.hasOwn(catalog, key),
      ),
      [],
    );
});
void test("public sitemap and canonicals cover four languages without private pages", () => {
  const entries = sitemap();
  assert.equal(entries.length, Object.keys(publicPages).length * locales.length);
  assert.equal(new Set(entries.map((entry) => entry.url)).size, Object.keys(publicPages).length * locales.length);
  assert.ok(entries.every((entry) => entry.alternates === undefined));
  for (const locale of locales)
    for (const route of Object.keys(publicPages) as Array<
      keyof typeof publicPages
    >) {
      const meta = pageMetadata(route, locale);
      assert.equal(
        meta.alternates?.canonical,
        "https://suomihaku.fi" + route.replace(/^\/en/, "/" + locale),
      );
      assert.equal(Object.keys(meta.alternates?.languages ?? {}).length, 4);
    }
  assert.ok(
    entries.every(
      (e) => !/(admin|business|dashboard|signin|explore)/.test(e.url),
    ),
  );
});
