import { test, expect } from "@playwright/test";
test("publication notice reuses data requests, ignores unchanged data and preserves filters", async ({
  page,
}, testInfo) => {
  let versionChanged = false;
  let dataCalls = 0;
  let versionCalls = 0;
  page.on("request", (request) => {
    if (request.url().includes("/api/statistics/publications")) versionCalls++;
  });
  await page.route("**/api/statistics/languages?*", async (route) => {

    const response = await route.fetch();
    expect(response.headers()["cache-control"]).toContain("no-store");
    const data = await response.json();
    expect(data.versionId).toBeTruthy();
    if (versionChanged) data.versionId = "synthetic-new-published-version";
    await route.fulfill({ response, json: data });
    dataCalls++;
  });
  await page.goto("/en/statistics?municipality=KU091&year=2025");
  await expect(page.getByRole("combobox", { name: "Municipality", exact: true })).toBeVisible();
  const notice = page.locator(".publication-notice");
  await expect(notice).toHaveCount(0);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  expect(versionCalls).toBe(0);
  const select = async (code: string) =>
    page.evaluate((code) => {
      const url = new URL(location.href);
      url.searchParams.set("municipality", code);
      window.history.replaceState(null, "", url.pathname + url.search);
    }, code);
  await select("KU837");
  await expect.poll(() => dataCalls).toBe(1);
  await expect(notice).toHaveCount(0);
  versionChanged = true;
  await select("KU049");
  await expect(notice).toContainText("New published data is available.");
  await notice.scrollIntoViewIfNeeded();
  await page.screenshot({
    path: `test-results/publication-notice-${testInfo.project.name}.png`,
  });
  await notice.getByRole("button", { name: "Refresh data" }).click();
  await expect(page).toHaveURL(/municipality=KU049&year=2025/);
  expect(versionCalls).toBe(0);
});

