import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { transform } from "esbuild";
import { createRequire } from "node:module";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { locales, copy } from "../../src/lib/i18n";
import { translator } from "../../src/lib/translate";

void test("all 12 contextual links preserve translated sentence text and URL locale", async () => {
  await mkdir("artifacts", { recursive: true });
  const outfile = path.resolve(`artifacts/seo-links-${process.pid}.cjs`);
  const compiled = await transform(
    await readFile("src/components/inline-text-link.tsx", "utf8"),
    { loader: "tsx", format: "cjs", jsx: "automatic" },
  );
  await writeFile(outfile, compiled.code);
  const { InlineTextLink } = createRequire(import.meta.url)(
    outfile,
  ) as typeof import("../../src/components/inline-text-link");
  const placements = [
    [
      "Compare population, annual change, age groups and registered mother tongues using the same year and municipality boundaries.",
      "population, annual change",
    ],
    [
      "Explore published statistics and service information today. AI answers and business listings are still being prepared.",
      "published statistics",
    ],
    [copy.search.note, "statistics"],
  ];
  for (const locale of locales) {
    const tr = translator(locale);
    for (const [sentence, anchor] of placements) {
      const text = tr(sentence);
      assert.ok(text.includes(tr(anchor)));
      const html = renderToStaticMarkup(
        createElement(InlineTextLink, {
          text,
          anchor: tr(anchor),
          href: `/${locale}/statistics`,
        }),
      );
      assert.ok(
        html.includes(`<a href="/${locale}/statistics">${tr(anchor)}</a>`),
      );
      assert.equal(
        html.replace(/<a\b[^>]*>|<\/a>/g, ""),
        renderToStaticMarkup(createElement("span", null, text)).slice(6, -7),
      );
      assert.equal((html.match(/<a\b/g) ?? []).length, 1);
    }
  }
  assert.equal(
    renderToStaticMarkup(
      createElement(InlineTextLink, {
        text: "<script>text</script>",
        anchor: "missing",
        href: "/fi/statistics",
      }),
    ),
    "&lt;script&gt;text&lt;/script&gt;",
  );
});
