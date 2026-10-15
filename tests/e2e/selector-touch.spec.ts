import { test, expect } from "@playwright/test";

test("touch selects searched municipalities and nearby weather", async ({ page, context, isMobile }) => {
  test.skip(!isMobile, "Touch regression runs on mobile Chromium and WebKit");
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 62.24, longitude: 25.74 });
  let nearbyRequests = 0;
  await page.route("**/api/weather-preview**", async route => {
    const nearby = route.request().url().endsWith("/location");
    if (nearby) nearbyRequests++;
    const forecast = { data: { generated: new Date().toISOString(), latitude: 62.24, longitude: 25.74, points: [{ time: new Date(Date.now()+3600000).toISOString(), temperature: 7, wind: 2 }] }, checked: Date.now(), failed: false };
    await route.fulfill({ json: nearby ? { ...forecast, warnings: { data: null, checked: null, failed: true }, warningRegion: null } : { available: false, forecast: { data: null, checked: null, failed: true }, warnings: { data: null, checked: null, failed: true } } });
  });
  await page.goto("/en/weather");
  const control = page.locator('input[role="combobox"]').first();
  await expect(control).toBeVisible();
  for (const label of ["Tampere", "Weather near me"]) {
    await control.scrollIntoViewIfNeeded();
    await control.tap();
    await control.fill(label);
    await page.getByRole("option", { name: label, exact: true }).tap();
    await expect(control).toHaveAttribute("aria-expanded", "false");
    await expect(control).toHaveValue(label);
  }
  await expect.poll(() => nearbyRequests).toBe(1);
  // Reopening and scrolling the option list must not select an item.
  await control.tap();
  const stored = control.locator('..').locator('select');
  await expect(stored).toHaveValue("location");
  await page.locator('.searchable-popup').evaluate(el => { el.scrollTop = 300; });
  await expect(stored).toHaveValue("location");
  await control.press("Escape");
  await expect(control).toHaveValue("Weather near me");
});
