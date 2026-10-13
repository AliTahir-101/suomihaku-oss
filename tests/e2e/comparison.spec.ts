import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { chooseOption } from "./select-helper";
import { chooseTheme } from "./theme-helper";

const url = "/en/statistics/compare?areas=KU091,KU837,KU049,KU853&year=2025";

test("comparison renders compact population and five default mother tongues", async ({ page }) => {
  await page.goto(url);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("How do municipalities compare?");
  const table = page.getByRole("table", { name: "People, life stages and language groups" });
  await expect(table.getByRole("columnheader")).toHaveText(["Measure", "Helsinki", "Tampere", "Espoo", "Turku"]);
  const population = table.getByRole("row").filter({ has: page.getByRole("rowheader", { name: "Population People", exact: true }) });
  await expect(population.getByRole("cell").first()).toContainText("694,392");
  await expect(population.getByRole("cell").first()).toContainText("+10,374 people");
  await expect(population.getByRole("cell").first()).toContainText("+1.5%");
  for (const language of ["Finnish", "Swedish", "English", "Russian", "Ukrainian"])
    await expect(table.getByRole("rowheader", { name: `Registered mother tongue: ${language} People and share of residents`, exact: true })).toBeVisible();
  await expect(table.getByRole("rowheader", { name: /Sámi|Urdu/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Services in Helsinki/ })).toHaveAttribute("href", "/en/services?municipality=091");
});

test("draft filters apply explicitly and survive reload with searched language", async ({ page }) => {
  await page.goto(url);
  await chooseOption(page.getByRole("combobox", { name: "Reference year", exact: true }), "2024");
  expect(new URL(page.url()).searchParams.get("year")).toBe("2025");
  await page.getByText("Choose measures and languages", { exact: true }).click();
  await expect(page.getByRole("checkbox", { name: "Urdu", exact: true })).toBeDisabled();
  await page.getByRole("checkbox", { name: "Swedish", exact: true }).uncheck();
  await page.getByRole("searchbox", { name: "Search languages" }).fill("Urdu");
  await page.getByRole("checkbox", { name: "Urdu", exact: true }).check();
  await page.getByRole("checkbox", { name: "Under 15", exact: true }).uncheck();
  await page.getByRole("button", { name: "Compare municipalities", exact: true }).click();
  await expect(page).toHaveURL(/year=2024/);
  const table = page.getByRole("table");
  await expect(table.getByRole("rowheader", { name: /Registered mother tongue: Urdu/ })).toBeVisible();
  await expect(table.getByRole("rowheader", { name: /Registered mother tongue: Swedish|Under 15/ })).toHaveCount(0);
  expect(new URL(page.url()).searchParams.get("languages")?.split(",")).toEqual(["fi", "en", "ru", "uk", "ur"]);
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Reference year", exact: true })).toHaveValue("2024");
  await expect(page.getByRole("table").getByRole("rowheader", { name: /Registered mother tongue: Urdu/ })).toBeVisible();
});

test("comparison works in both themes without page overflow or accessibility violations", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(url);
  await expect(page.getByRole("combobox", { name: "Municipality 1", exact: true })).toHaveValue("Helsinki");
  for (const theme of ["light", "dark"] as const) {
    await chooseTheme(page, theme);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze()).violations).toEqual([]);
  }
  expect(errors).toEqual([]);
});
