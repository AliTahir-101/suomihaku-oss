import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("municipality map, exact tables, year filters and accessible themes", async ({
  page,
}) => {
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
  await page
    .locator(".finland-map path")
    .filter({ has: page.locator("title", { hasText: "Inari:" }) })
    .click();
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
  await context.close();
});
