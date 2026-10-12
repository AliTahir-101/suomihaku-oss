import { test, expect } from "@playwright/test";
import { chooseOption } from "./select-helper";
test("map filters preserve a shareable view without server navigation", async ({
  page,
}) => {
  await page.goto("/en/statistics");
  await expect(page.locator("[data-selected-area]")).toHaveAttribute(
    "data-selected-area",
    "KU091",
  );
  await expect(page.locator(".municipality-selection-marker")).toBeVisible();
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.isNavigationRequest() || request.headers()["rsc"] === "1")
      requests.push(request.url());
  });
  await chooseOption(page.getByLabel("Municipality", { exact: true }), "KU837");
  await chooseOption(page.getByLabel("Reference year"), "2024");
  await chooseOption(page.getByLabel("Map measure"), "population");
  await expect(page).toHaveURL(
    /municipality=KU837.*year=2024.*measure=population/,
  );
  await expect(page.locator("[data-selected-area]")).toHaveAttribute(
    "data-selected-area",
    "KU837",
  );
  expect(requests).toEqual([]);
  await page.reload();
  await expect(page.getByLabel("Municipality", { exact: true })).toHaveValue(
    "Tampere",
  );
  await expect(page.getByLabel("Reference year")).toHaveValue("2024");
  await expect(page.getByLabel("Map measure")).toHaveValue("Population count");
});

test("public data pages remain available without JavaScript", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    baseURL,
  });
  const page = await context.newPage();
  for (const route of ["/en/services", "/en/statistics/origins"]) {
    await page.goto(route);
    const plain = page.getByRole("link", {
      name: "View this page without animations or JavaScript",
    });
    if (await plain.isVisible()) await plain.click();
    await expect(page.locator("main h1")).toBeVisible();
    await expect(page.locator(".section-loading")).toHaveCount(0);
  }
  await context.close();
});

test("population measure switches close the picker and do not fetch data", async ({
  page,
}) => {
  await page.goto("/en/statistics?measure=population");
  await expect(
    page.getByRole("combobox", { name: "Map measure", exact: true }),
  ).toHaveValue("Population count");
  const dataRequests: string[] = [];
  page.on("request", (request) => {
    if (
      request.url().includes("/api/statistics/") ||
      request.headers()["rsc"] === "1"
    )
      dataRequests.push(request.url());
  });
  await page
    .getByRole("combobox", { name: "Map measure", exact: true })
    .click();
  await page
    .getByRole("option", { name: "Annual population growth", exact: true })
    .click();
  await expect(
    page.getByRole("combobox", { name: "Map measure", exact: true }),
  ).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator(".searchable-popup")).toHaveCount(0);
  await expect(page.locator(".map-loading-overlay")).toHaveCount(0);
  await expect(page).toHaveURL(/measure=growth/);
  expect(dataRequests).toEqual([]);
});
