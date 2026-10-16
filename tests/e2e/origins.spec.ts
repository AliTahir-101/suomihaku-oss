import { chooseOption } from "./select-helper";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("origin views distinguish arrivals, birth countries and unsupported municipality ages", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.goto("/en/statistics/origins");
  await expect(
    page.getByRole("heading", { name: "Where people come from." }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "Top ten origin countries" })
      .getByRole("listitem"),
  ).toHaveCount(10);
  await expect(
    page.getByText("Counts moves during the year, not people.", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("columnheader", { name: "Moves", exact: true }).first(),
  ).toBeVisible();
  await chooseOption(
    page.getByRole("combobox", { name: "Age group", exact: true }),
    "25-34",
  );
  await page.getByRole("button", { name: "Update view" }).click();
  await expect(page).toHaveURL(/age=25-34/);
  const ranking = page.getByRole("region", {
    name: "Top ten origin countries",
  });
  await ranking.locator("ol a").nth(1).click();
  await expect(page).toHaveURL(/country=/);
  await expect(
    page
      .getByRole("region", { name: "Selected country trend" })
      .getByRole("table")
      .first(),
  ).toBeVisible();
  await chooseOption(
    page.getByRole("combobox", { name: "Population view", exact: true }),
    "birth-municipalities",
  );
  await page.getByRole("button", { name: "Update view" }).click();
  await expect(
    page.getByRole("combobox", { name: "Age group", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("columnheader", { name: "People", exact: true }).first(),
  ).toBeVisible();
  await chooseOption(
    page.getByRole("combobox", { name: "Area", exact: true }),
    "KU091",
  );
  await page.getByRole("button", { name: "Update view" }).click();
  await expect(
    page.locator(".origin-heading").getByText(/Helsinki/),
  ).toBeVisible();
  await expect(
    page.getByText("The municipality table does not publish age breakdowns.", {
      exact: false,
    }),
  ).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("origin counts and filters remain usable without JavaScript", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(
    "/en/statistics/origins?view=birth-regions&country=586&plain=1",
  );
  await expect(
    page.getByRole("heading", { name: "Pakistan", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Year", { exact: true }).selectOption("2020");
  await page.getByRole("button", { name: "Update view" }).click();
  await expect(page).toHaveURL(/year=2020/);
  await context.close();
});

test("country chart selections preserve the reader's scroll position", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en/statistics/origins");
  await expect(
    page.getByRole("button", { name: /^Appearance:/ }),
  ).toBeEnabled();
  const country = page
    .getByRole("region", { name: "Top ten origin countries" })
    .locator("ol a")
    .nth(1);
  await country.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => window.scrollY);
  expect(before).toBeGreaterThan(100);
  const name = await country.locator(".origin-bar-label > span").innerText();
  await country.click();
  await expect(
    page
      .getByRole("region", { name: "Selected country trend" })
      .getByRole("heading", { name: name.replace(/^\d+\. /, ""), exact: true }),
  ).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(before - 50);
  expect(
    Math.abs((await page.evaluate(() => window.scrollY)) - before),
  ).toBeLessThan(50);
});

test("choosing an origin keeps the chart at the same reading position", async ({
  page,
}) => {
  await page.goto("/en/statistics/origins?view=birth-regions&year=2024");
  const choice = page
    .getByRole("region", { name: "Top ten origin countries" })
    .locator("ol a")
    .nth(1);
  await choice.scrollIntoViewIfNeeded();
  const before = await choice.boundingBox();
  await choice.click();
  await expect(page).toHaveURL(/country=/);
  await expect(choice).toHaveAttribute("aria-current", "true");
  const after = await choice.boundingBox();
  expect(before).not.toBeNull();
  expect(after).not.toBeNull();
  expect(Math.abs(after!.y - before!.y)).toBeLessThan(10);
  await expect(page.locator(".section-loading")).toHaveCount(0);
});
