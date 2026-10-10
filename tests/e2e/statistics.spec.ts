import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("municipality map, exact tables, year filters and accessible themes", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.goto("/en/statistics");
  await expect(
    page.getByRole("heading", { name: "A place for your next chapter." }),
  ).toBeVisible();
  await expect(page.getByLabel("Municipality", { exact: true })).toBeVisible();
  await page.getByLabel("Municipality", { exact: true }).selectOption("KU837");
  const area = page.getByRole("region", { name: "Selected area statistics" });
  await expect(
    area.getByRole("heading", { name: "Tampere", exact: true }),
  ).toBeVisible();
  await expect(area.locator(".population-number")).toHaveText("263,337");
  await page.getByLabel("Reference year").selectOption("2020");
  await expect(area.locator(".population-number")).toHaveText("241,009");
  await expect(area.locator(".area-changes")).toContainText("Unavailable");
  await page.getByLabel("Map measure").selectOption("population");
  await expect(
    page.getByRole("region", { name: "Municipality map" }),
  ).toContainText("not density");
  await page.getByLabel("Reference year").selectOption("2025");
  await page.locator('[data-area="KU148"]').click();
  await expect(
    area.getByRole("heading", { name: "Inari", exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Municipality", { exact: true })).toHaveValue(
    "KU148",
  );
  await page
    .getByText("Open the full comparison table", { exact: true })
    .click();
  await expect(
    page
      .getByRole("region", { name: "Municipality comparison" })
      .locator("tbody tr"),
  ).toHaveCount(308);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("statistics retain exact values without JavaScript", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(
    (process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000") + "/en/statistics",
  );
  await expect(
    page.getByRole("table", { name: /Population and annual change/ }),
  ).toBeVisible();
  await expect(page.locator(".statistics-provenance")).toContainText(
    "Statistics Finland",
  );
  await expect(
    page
      .getByRole("region", { name: "Age groups", exact: true })
      .getByRole("table")
      .first(),
  ).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "Registered mother tongue", exact: true })
      .getByRole("table")
      .first(),
  ).toBeVisible();
  await context.close();
});

test("demographic map layers, profiles, trends and exact comparisons", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.goto("/en/statistics");
  await page.getByLabel("Municipality", { exact: true }).selectOption("SSS");
  const age = page.getByRole("region", { name: "Age groups", exact: true });
  const language = page.getByRole("region", {
    name: "Registered mother tongue",
    exact: true,
  });
  await expect(age.getByRole("row", { name: "Under 15 14.3%" })).toBeVisible();
  await page.getByLabel("Map measure").selectOption("age:vaesto_yli64_p");
  const map = page.getByRole("region", {
    name: "Municipality map",
    exact: true,
  });
  await expect(map.locator('[aria-live="polite"]')).toContainText("23.8%");
  await page.getByLabel("Reference year").selectOption("2024");
  await expect(
    language.getByRole("row").filter({ hasText: "Other mother tongues" }),
  ).toContainText("610,148");
  await page
    .getByLabel("Map measure")
    .selectOption("language:vaesto_kieli_ulk");
  await expect(map.locator('[aria-live="polite"]')).toContainText("10.83%");
  await page.getByLabel("Language trend").selectOption("vaesto_kieli_se");
  await expect(
    language.getByRole("heading", { name: "Sámi over time" }),
  ).toBeVisible();
  await page
    .getByLabel("Age trend", { exact: true })
    .selectOption("vaesto_alle15_p");
  await expect(
    age.getByRole("heading", { name: "Under 15 over time" }),
  ).toBeVisible();
  await page.getByLabel("Municipality", { exact: true }).selectOption("KU148");
  await expect(age).toContainText("Inari · 31 December 2024");
  await page
    .getByText("Open the full comparison table", { exact: true })
    .click();
  const comparison = page.getByRole("region", {
    name: "Municipality comparison",
  });
  await expect(
    comparison.getByRole("columnheader", {
      name: "Other mother tongues (% of residents)",
    }),
  ).toBeVisible();
  await expect(comparison.locator("tbody tr")).toHaveCount(308);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("chart details support focus, hover, tap and dismissal without native hover labels", async ({
  page,
}, info) => {
  await page.goto("/en/statistics");
  await expect(
    page.getByRole("combobox", { name: "Appearance", exact: true }),
  ).toBeEnabled();
  await expect(page.locator(".chart-interaction svg title")).toHaveCount(0);
  const age = page.getByRole("region", { name: "Age groups", exact: true });
  const segment = age.getByRole("button", { name: /Under 15:.*Show trend/ });
  await segment.focus();
  await expect(age.getByRole("tooltip")).toContainText("Under 15");
  await expect(age.getByRole("tooltip")).toContainText("of residents");
  await page.keyboard.press("Escape");
  await expect(age.getByRole("tooltip")).toHaveCount(0);
  const point = age.locator(".trend-dot").last();
  if (info.project.name === "mobile") await point.tap();
  else await point.hover();
  await expect(age.getByRole("tooltip")).toContainText("2025");
  await expect(age.getByRole("tooltip")).toContainText("Helsinki");
  await point.focus();
  await expect(point).toHaveAttribute("aria-describedby", /.+/);
  await page.keyboard.press("Escape");
  await expect(age.getByRole("tooltip")).toHaveCount(0);
  const population = page.getByRole("region", {
    name: "Selected area statistics",
  });
  await population.locator(".trend-dot").last().focus();
  await expect(population.getByRole("tooltip")).toContainText("residents");
  await page
    .getByRole("heading", { name: "A place for your next chapter." })
    .click();
  await expect(page.getByRole("tooltip")).toHaveCount(0);
});
