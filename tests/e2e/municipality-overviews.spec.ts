import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { chooseOption } from "./select-helper";
import { chooseTheme } from "./theme-helper";
test.setTimeout(90000);
test("section navigation and municipality overviews preserve scope and coverage", async ({
  page,
}) => {
  await page.goto("/en/statistics/compare?areas=KU091,KU837&year=2025");
  const nav = page.getByRole("navigation", { name: "On this page" });
  await nav.getByRole("link", { name: "Housing costs" }).click();
  await expect(page).toHaveURL(/year=2025#housing-heading$/);
  await expect(page.locator("#housing-heading")).toBeInViewport();
  await page.goto("/en/municipalities/KU091");
  await expect(
    page.getByRole("heading", { name: "Helsinki", exact: true }),
  ).toBeVisible();
  const work = page.locator('section[aria-labelledby="employment-heading"]');
  await expect(work).toContainText("2024");
  await expect(work).not.toContainText("Tampere");
  await expect(
    page.getByRole("link", { name: "Find services", exact: true }).last(),
  ).toHaveAttribute("href", "/en/services?municipality=091");
  for (const theme of ["light", "dark"] as const) {
    await chooseTheme(page, theme);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
    const result = await new AxeBuilder({ page })
      .include(".municipality-page")
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(result.violations).toEqual([]);
  }
  await chooseOption(
    page.getByRole("combobox", { name: "Municipality", exact: true }),
    "KU049",
  );
  await page.getByRole("button", { name: "Open overview" }).click();
  await expect(page).toHaveURL(/\/en\/municipalities\/KU049$/);
  await expect(
    page.locator('section[aria-labelledby="housing-heading"]'),
  ).toContainText("Not published for this municipality");
  await page.screenshot({
    path: `test-results/overview-${test.info().project.name}.png`,
    fullPage: true,
  });
  const response = await page.goto("/en/municipalities/KU999999");
  expect(response?.status()).toBe(404);
});

test("localized overview metadata and picker work without JavaScript", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  for (const [locale, title] of [
    ["fi", "Kunnan yleiskatsaus"],
    ["sv", "Kommunöversikt"],
    ["ru", "Обзор муниципалитета"],
  ]) {
    await page.goto(
      `${process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000"}/${locale}/municipalities/KU091`,
    );
    await expect(page.locator(".statistics-intro .eyebrow")).toContainText(title);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `https://suomihaku.fi/${locale}/municipalities/KU091`,
    );
  }
  await page.goto(
    `${process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000"}/en/municipalities`,
  );
  await page.locator('select[name="area"]').selectOption("KU837");
  await page.getByRole("button", { name: "Open overview" }).click();
  await expect(page).toHaveURL(/\/en\/municipalities\/KU837$/);
  await expect(
    page.getByRole("heading", { name: "Tampere", exact: true }),
  ).toBeVisible();
  await context.close();
});
