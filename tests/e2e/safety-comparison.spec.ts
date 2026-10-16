import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
test.skip(process.env.E2E_SAFETY !== "1", "Requires local live safety import");
test("local crime/road values, provisional labels, selection and CSV agree", async ({
  page,
  isMobile,
}) => {
  await page.goto(
    "/en/statistics/compare?areas=KU091,KU837&year=2025&measures=crime-theft,road-accidents,road-deaths&languages=",
  );
  // Wait for the five native fallback selectors to become searchable controls.
  await expect(
    page.locator('.comparison-filters input[role="combobox"]'),
  ).toHaveCount(5);
  await expect(
    page.getByText(
      "Green indicates an increase; red indicates a decrease—not whether the change is good or bad.",
      { exact: true },
    ),
  ).toBeVisible();
  const theft = page.locator('[data-safety-measure="crime-theft"]');
  await expect(theft.locator("td").first().locator("strong")).toHaveText(
    "37,196",
  );
  await expect(theft.locator("td").first()).toContainText("37,196");
  await expect(theft.locator("td").first()).toContainText(
    "53.57 · Per 1,000 residents",
  );
  await expect(theft.locator("td details")).toHaveCount(0);
  const accidents = page.locator('[data-safety-measure="road-accidents"]');
  await expect(accidents.locator("td").first().locator("strong")).toHaveText(
    "258",
  );
  await expect(accidents.locator("td").first()).toContainText("Preliminary");
  const options = page.getByText("Choose measures and languages", {
    exact: true,
  });
  if (isMobile) await options.tap();
  else await options.click();
  await page
    .getByRole("checkbox", { name: "Recorded assault offences", exact: true })
    .check();
  await page
    .getByRole("button", { name: "Compare municipalities", exact: true })
    .click();
  await expect(
    page.locator('[data-safety-measure="crime-assault"]'),
  ).toBeVisible();
  const event = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download selected data (CSV)" })
    .click();
  const download = await event;
  const text = await readFile((await download.path())!, "utf8");
  expect(text).toContain("crime-theft-count");
  expect(text).toContain("37196");
  expect(text).toContain("preliminary");
  const accessibility = await new AxeBuilder({ page })
    .include(".comparison-filters")
    .analyze();
  expect(accessibility.violations).toEqual([]);
  await page.goto(
    "/en/statistics/compare?areas=KU091,KU766&year=2025&measures=road-accidents&languages=",
  );
  await expect(
    page.locator('[data-safety-measure="road-accidents"] td').last(),
  ).toContainText("Unavailable");
  await expect(
    page.locator('[data-safety-measure="road-accidents"] td').last(),
  ).toContainText("not zero");
});
