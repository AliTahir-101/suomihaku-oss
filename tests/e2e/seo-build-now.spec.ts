import { test, expect } from "@playwright/test";
import { locales, copy } from "../../src/lib/i18n";
import { translator } from "../../src/lib/translate";
import { publicPages } from "../../src/lib/site-metadata";
import { homepageDescriptions } from "../fixtures/seo-homepage-descriptions";

for (const locale of locales) {
  test(`SEO metadata, heading and contextual links: ${locale}`, async ({
    page,
  }) => {
    const tr = translator(locale);
    for (const route of [
      "/statistics",
      "/statistics/compare",
      "/about",
      "",
      "/services",
    ] as const) {
      await page.goto(`/${locale}${route}`);
      const [title, pageDescription] = publicPages[`/en${route}`].map((key) =>
        tr(key),
      );
      const description = route === "" ? homepageDescriptions[locale] : pageDescription;
      await expect(page).toHaveTitle(`${title} · Suomihaku`);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute(
        "content",
        description,
      );
      await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
        "content",
        `${title} · Suomihaku`,
      );
      await expect(
        page.locator('meta[property="og:description"]'),
      ).toHaveAttribute("content", description);
      await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute(
        "content",
        title,
      );
      await expect(
        page.locator('meta[name="twitter:description"]'),
      ).toHaveAttribute("content", description);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        `https://suomihaku.fi/${locale}${route}`,
      );
      for (const language of [...locales, "x-default"])
        await expect(
          page.locator(`link[hreflang="${language}"]`),
        ).toHaveAttribute(
          "href",
          `https://suomihaku.fi/${language === "x-default" ? "fi" : language}${route}`,
        );

      if (route === "/statistics") {
        await expect(page.locator("h1")).toHaveCount(1);
        await expect(page.locator("h1")).toHaveText(title);
        await expect(page.locator("h1 + p")).toHaveText(
          tr("A place for your next chapter."),
        );
        for (const width of [320, 390, 1280]) {
          await page.setViewportSize({ width, height: 900 });
          const bounds = await page
            .locator(".statistics-intro")
            .evaluate((element) => {
              const heading = element.querySelector("h1")!;
              const range = document.createRange();
              range.selectNodeContents(heading);
              return {
                pageWidth: document.documentElement.scrollWidth,
                viewport: window.innerWidth,
                lines: [...range.getClientRects()].map((rect) => ({
                  left: rect.left,
                  right: rect.right,
                })),
              };
            });
          expect(bounds.pageWidth).toBeLessThanOrEqual(bounds.viewport);
          for (const line of bounds.lines) {
            expect(line.left).toBeGreaterThanOrEqual(0);
            expect(line.right).toBeLessThanOrEqual(width);
          }
        }
      }

      const placement =
        route === "/statistics/compare"
          ? [
              ".statistics-intro > p:last-child",
              "Compare population, annual change, age groups and registered mother tongues using the same year and municipality boundaries.",
              "population, annual change",
            ]
          : route === "/about"
            ? [
                ".principles > p:first-of-type",
                "Explore published statistics and service information today. AI answers and business listings are still being prepared.",
                "published statistics",
              ]
            : route === ""
              ? ["#search-note", copy.search.note, "statistics"]
              : null;
      if (placement) {
        const [selector, sentence, anchor] = placement;
        const paragraph = page.locator(selector);
        await expect(paragraph).toHaveText(tr(sentence));
        await expect(
          paragraph.getByRole("link", { name: tr(anchor), exact: true }),
        ).toHaveAttribute("href", `/${locale}/statistics`);
        await expect(paragraph.locator("a")).toHaveCount(1);
      }
      if (route === "")
        await expect(page.locator(".hero-copy .lead")).toHaveText(
          tr(copy.search.intro),
        );
      if (route === "/services") {
        // With database access disabled, the existing Helsinki fallback renders.
        await expect(page.locator("h1")).toHaveCount(1);
        expect([
          tr("Find help across Finland."),
          tr("Services in Helsinki."),
        ]).toContain(await page.locator("h1").textContent());
      }
    }
  });
}
