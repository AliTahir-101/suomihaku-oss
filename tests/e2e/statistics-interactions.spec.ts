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
