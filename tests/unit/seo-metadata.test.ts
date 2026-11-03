import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { homepageDescriptions } from "../fixtures/seo-homepage-descriptions";
import { NextRequest } from "next/server";
import { middleware } from "../../src/middleware";
import sitemap from "../../src/app/sitemap";
import { locales } from "../../src/lib/i18n";
import { localeMessages, translator } from "../../src/lib/translate";
import {
  pageMetadata,
  publicPages,
  siteUrl,
} from "../../src/lib/site-metadata";

const titles = {
  fi: "Kuntien asukasluvut ja väestötilastot",
  en: "Finnish cities and municipalities by population",
  sv: "Finlands städer och kommuner efter invånarantal",
  ru: "Города и муниципалитеты Финляндии по населению",
};

void test("statistics titles, descriptions and social metadata agree in four locales", () => {
  for (const locale of locales) {
    const meta = pageMetadata("/en/statistics", locale);
    const title = titles[locale];
    const description = translator(locale)(publicPages["/en/statistics"][1]);
    assert.equal(meta.title, title);
    assert.ok(`${title} · Suomihaku`.length <= 60);
    assert.doesNotMatch(title, /\d|[\u2013\u2014]/);
    assert.ok(description.length <= 160);
    assert.equal(meta.description, description);
    assert.equal(meta.openGraph?.title, `${title} · Suomihaku`);
    assert.equal(meta.openGraph?.description, description);
    assert.equal(meta.twitter?.title, title);
    assert.equal(meta.twitter?.description, description);
    if (locale !== "en") {
      for (const key of publicPages["/en/statistics"])
        assert.ok(Object.hasOwn(localeMessages(locale), key));
    }
  }
});

void test("only the Finnish directory metadata title changes, not its visible heading", () => {
  const expected = {
    fi: "Palveluhaku: löydä julkiset palvelut",
    en: "Find help across Finland",
    sv: "Hitta hjälp i hela Finland",
    ru: "Найдите помощь по всей Финляндии",
  };
  for (const locale of locales)
    assert.equal(pageMetadata("/en/services", locale).title, expected[locale]);
  assert.equal(
    translator("fi")("Find help across Finland."),
    "Löydä apua kaikkialta Suomesta.",
  );
});

void test("all public pages retain canonicals and have Finnish x-default plus four locales", () => {
  for (const path of Object.keys(publicPages) as Array<
    keyof typeof publicPages
  >) {
    for (const locale of locales) {
      const meta = pageMetadata(path, locale);
      assert.equal(
        meta.alternates?.canonical,
        siteUrl + path.replace(/^\/en/, `/${locale}`),
      );
      assert.deepEqual(meta.alternates?.languages, {
        ...Object.fromEntries(
          locales.map((language) => [
            language,
            siteUrl + path.replace(/^\/en/, `/${language}`),
          ]),
        ),
        "x-default": siteUrl + path.replace(/^\/en/, "/fi"),
      });
    }
  }
});

void test("homepage descriptions retain the original public service figure in four locales", () => {
  for (const locale of locales) {
    const meta = pageMetadata("/en", locale);
    assert.equal(meta.description, homepageDescriptions[locale]);
    assert.equal(meta.openGraph?.description, homepageDescriptions[locale]);
    assert.equal(meta.twitter?.description, homepageDescriptions[locale]);
  }
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  assert.equal(
    layout.match(/description: tr\(\s*"([^"]+)"/)?.[1],
    homepageDescriptions.en,
  );
});

void test("sitemap has exactly 28 URLs allowed by production middleware; privacy stays noindex", () => {
  const previous = process.env.APP_ENV;
  process.env.APP_ENV = "production";
  try {
    const entries = sitemap();
    assert.equal(entries.length, 28);
    assert.equal(new Set(entries.map((entry) => entry.url)).size, 28);
    for (const entry of entries) {
      assert.doesNotMatch(entry.url, /privacy/);
      assert.equal(
        middleware(new NextRequest(entry.url)).headers.get("X-Robots-Tag"),
        "index, follow",
      );
    }
    for (const locale of locales)
      assert.equal(
        middleware(new NextRequest(`${siteUrl}/${locale}/privacy`)).headers.get(
          "X-Robots-Tag",
        ),
        "noindex, nofollow",
      );
  } finally {
    if (previous === undefined) Reflect.deleteProperty(process.env, "APP_ENV");
    else process.env.APP_ENV = previous;
  }
});
