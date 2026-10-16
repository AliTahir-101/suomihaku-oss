import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test.skip(
  process.env.E2E_WEATHER_COMPARISON !== "1",
  "Requires populated local weather history",
);
test("weather is optional and appears in the main table and CSV", async ({
  page,
  isMobile,
}) => {
  test.setTimeout(120000);
  await page.goto("/en/statistics/compare?areas=KU091%2CKU837&year=2025");
  await expect(page.locator("[data-weather-measure]")).toHaveCount(0);
  await expect(page.locator("#weather-history-heading")).toHaveCount(0);
  await expect(page.locator(".searchable-select input").first()).toBeVisible({
    timeout: 30000,
  });
  await page
    .getByText("Choose measures and languages", { exact: true })
    .click();
  const checkbox = page.getByRole("checkbox", {
    name: "Highest recorded temperature",
    exact: true,
  });
  if (isMobile) await checkbox.tap();
  else await checkbox.check();
  await page
    .getByRole("button", { name: "Compare municipalities", exact: true })
    .click();
  const row = page.locator('[data-weather-measure="weather-high"]');
  await expect(row).toBeVisible({ timeout: 30000 });
  await expect(row.locator("td").first()).toContainText("°C");
  await row.getByText("Station and coverage", { exact: true }).first().click();
  await expect(row).toContainText("365/365 reporting days");
  await expect(row).toContainText("366/366 reporting days");
  await expect(row).toContainText("Compared with 2024");
  expect(
    (await new AxeBuilder({ page }).include(".comparison-table-wrap").analyze())
      .violations,
  ).toEqual([]);
  await page.emulateMedia({ colorScheme: "dark" });
  await row.screenshot({
    path: `artifacts/weather-annual-${isMobile ? "mobile" : "desktop"}.png`,
  });
  const downloadPromise = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download selected data (CSV)", exact: true })
    .click();
  const download = await downloadPromise;
  const stream = await download.createReadStream();
  let csv = "";
  for await (const part of stream!) csv += part.toString();
  expect(csv).toContain("weather-high");
  expect(csv).toContain("weather-high-change");
  expect(csv).toContain("FMI");
});
test("missing station remains unavailable", async ({ page }) => {
  await page.goto(
    "/en/statistics/compare?areas=KU091%2CKU019&year=2025&measures=weather-mean&languages=",
  );
  const row = page.locator('[data-weather-measure="weather-mean"]');
  await expect(row.locator("td").last()).toContainText("Unavailable");
  await row.getByText("Station and coverage", { exact: true }).last().click();
  await expect(row).toContainText(
    "No matching station in the published history",
  );
});

test("rent bars and change colours stay consistent", async ({
  page,
  isMobile,
}) => {
  test.setTimeout(120000);
  await page.goto(
    "/en/statistics/compare?areas=KU091%2CKU837&year=2025&measures=vaerak-vaesto%2Cweather-high&languages=fi",
  );
  await expect(
    page.getByRole("heading", {
      name: "Selected measures and language groups",
    }),
  ).toBeVisible();
  const trend = page
    .locator('[data-weather-measure="weather-high"] .comparison-change')
    .first();
  await expect(trend).toHaveClass(/increase/);
  for (const theme of ["light", "dark"]) {
    await page.evaluate(
      (t) => document.documentElement.setAttribute("data-theme", t),
      theme,
    );
    const population = page.locator(".comparison-population-change").first();
    expect(
      await population
        .locator(".comparison-period")
        .evaluate((el) => getComputedStyle(el).color),
    ).toBe(await population.evaluate((el) => getComputedStyle(el).color));
    expect(await trend.evaluate((el) => getComputedStyle(el).color)).toBe(
      theme === "light" ? "rgb(23, 107, 71)" : "rgb(131, 219, 173)",
    );
  }
  const chart = page.getByTestId("rent-bar-chart");
  await chart.scrollIntoViewIfNeeded();
  await expect(chart.locator("svg")).toBeVisible({ timeout: 30000 });
  const legend = chart.locator("svg text").filter({ hasText: /^Helsinki$/ });
  await expect(legend).toHaveCount(1);
  await expect(
    chart.locator("svg text").filter({ hasText: /^\d+[.,]\d{2}$/ }),
  ).toHaveCount(2);
  const before = await chart.locator("svg").innerHTML();
  const legendTransform = await legend.getAttribute("transform");
  const legendIcon = chart
    .locator(`svg path[transform="${legendTransform}"]`)
    .first();
  await legendIcon.scrollIntoViewIfNeeded();
  if (isMobile) await legendIcon.tap();
  else await legend.click();
  await expect.poll(() => chart.locator("svg").innerHTML()).not.toBe(before);
  if (isMobile) await legendIcon.tap();
  else await legend.click();
  await chart.screenshot({ path: "artifacts/rent-bars-review.png" });
});
