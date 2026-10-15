import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { chooseOption } from "./select-helper";
import { chooseTheme } from "./theme-helper";
test.setTimeout(90000);
test("employment and housing retain their own dates, measures and honest coverage", async ({
  page,
}) => {
  await page.goto(
    "/en/statistics/compare?areas=KU091%2CKU837%2CKU049%2CKU853&year=2025",
  );
  const employment = page.locator(
    'section[aria-labelledby="employment-heading"]',
  );
  const housing = page.locator('section[aria-labelledby="housing-heading"]');
  await expect(employment).toBeVisible();
  await expect(employment).toContainText("2024");
  await expect(housing).toContainText("2026Q2");
  await expect(housing).toContainText(
    "separate from the population reference year (2025)",
  );
  await page
    .getByRole("navigation", { name: "On this page" })
    .getByRole("link", { name: "Housing costs" })
    .click();
  await expect(page.locator("#housing-heading")).toBeInViewport();
  await expect(page.locator('a[href*="/municipalities"]')).toHaveCount(0);
  await expect(employment.locator(".comparison-explanation")).toContainText(
    "For 2024",
  );
  await expect(housing.locator(".comparison-explanation")).toContainText(
    "For 2026Q2",
  );
  await expect(housing.locator(".comparison-explanation")).toContainText(
    "No usable figure for this selection: Espoo",
  );
  const oldSummary = await employment
    .locator(".comparison-explanation")
    .textContent();
  const old = await employment.locator("article strong").allTextContents();
  await chooseOption(
    page.getByRole("combobox", { name: "Employment measure" }),
    "tyokay-tyottomyysaste",
  );
  await expect
    .poll(() => employment.locator("article strong").allTextContents())
    .not.toEqual(old);
  await expect(employment.locator(".comparison-explanation")).not.toHaveText(
    oldSummary!,
  );
  const point = employment.locator("circle[data-point]").first();
  await point.focus();
  await expect(employment.getByRole("tooltip")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(employment.getByRole("tooltip")).toHaveCount(0);
  const rent = housing.locator(".economy-rent-row").first().locator("strong");
  const before = await rent.textContent();
  await chooseOption(page.getByRole("combobox", { name: "Flat size" }), "2");
  await expect(rent).not.toHaveText(before!);
  await expect(housing.locator(".comparison-explanation")).toContainText(
    "€/m²",
  );
  await expect(
    housing.locator(".economy-rent-row").filter({ hasText: "Espoo" }).first(),
  ).toContainText("Not published for this municipality");
  await chooseOption(
    page.getByRole("combobox", { name: "Housing quarter" }),
    "2025Q1",
  );
  await expect(
    page.getByRole("combobox", { name: "Housing quarter" }),
  ).toHaveValue("2025Q1");
  await expect(housing.locator(".comparison-explanation")).toContainText(
    "For 2025Q1",
  );
  await chooseOption(
    page.getByRole("combobox", { name: "Housing quarter" }),
    "2026Q2",
  );
  await expect(
    page.getByRole("combobox", { name: "Housing quarter" }),
  ).toHaveValue("2026Q2");
  await expect(page).toHaveURL(/year=2025/);
  for (const theme of ["light", "dark"] as const) {
    await chooseTheme(page, theme);
    await expect
      .poll(() =>
        page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      )
      .toBe(true);
    const result = await new AxeBuilder({ page })
      .include(".economy-sections")
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(result.violations).toEqual([]);
  }
  await housing.screenshot({
    path: `test-results/economy-${test.info().project.name}.png`,
  });
});

test("housing explains a selection without comparable published figures", async ({
  page,
}) => {
  await page.goto("/en/statistics/compare?areas=KU005%2CKU009&year=2025");
  const housing = page.locator('section[aria-labelledby="housing-heading"]');
  await expect(housing.locator(".comparison-explanation")).toContainText(
    "A comparison needs available figures for at least two selected municipalities",
  );
  await expect(housing.locator(".comparison-explanation")).toContainText(
    "Missing or withheld figures are not zero",
  );
  await expect(housing.locator(".comparison-explanation")).not.toContainText(
    "range from",
  );
});
