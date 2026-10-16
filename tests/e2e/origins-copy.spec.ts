import { test, expect } from "@playwright/test";
const headlines = {
  en: "Get to know Finland. Find your footing.",
  fi: "Tutustu Suomeen. Löydä oma suuntasi.",
  sv: "Lär känna Finland. Hitta din väg.",
  ru: "Узнайте Финляндию. Найдите свой путь.",
};
for (const [locale, headline] of Object.entries(headlines)) {
  test(`localized homepage and origins meaning: ${locale}`, async ({
    page,
  }) => {
    await page.goto(`/${locale}`);
    await expect(page.locator("h1")).toHaveText(headline);
    await expect(page).toHaveTitle(headline + " · Suomihaku");
    const description = await page
      .locator('meta[name="description"]')
      .getAttribute("content");
    await expect(page.locator(".hero-copy .lead")).toHaveText(description!);
    await expect(
      page.locator('meta[property="og:description"]'),
    ).toHaveAttribute("content", description!);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      `https://suomihaku.fi/social/suomihaku-${locale}-v2.png`,
    );
    const image = await page.request.get(`/social/suomihaku-${locale}-v2.png`);
    expect(image.status()).toBe(200);
    await page.goto(`/${locale}/statistics/origins?view=arrivals&year=2024`);
    await expect(
      page.locator("[data-origin-explanation] strong"),
    ).toContainText("2024");
    const arrivals = await page
      .locator("[data-origin-explanation]")
      .innerText();
    await page.goto(
      `/${locale}/statistics/origins?view=birth-regions&year=2025`,
    );
    await expect(
      page.locator("[data-origin-explanation] strong"),
    ).toContainText("2025");
    expect(
      await page.locator("[data-origin-explanation]").innerText(),
    ).not.toBe(arrivals);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}
