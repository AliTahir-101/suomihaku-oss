import { test, expect } from "@playwright/test";
import { chooseOption } from "./select-helper";

test("nearby weather works after client navigation from a non-weather document", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({
    latitude: 62.24,
    longitude: 25.74,
    accuracy: 25,
  });
  let requests = 0;
  await page.route("**/api/weather-preview**", async (route) => {
    if (route.request().url().endsWith("/location")) {
      requests++;
      expect(route.request().postDataJSON()).toMatchObject({
        latitude: 62.24,
        longitude: 25.74,
      });
      return route.fulfill({
        json: {
          data: {
            generated: new Date().toISOString(),
            latitude: 62.24,
            longitude: 25.74,
            points: [
              {
                time: new Date(
                  Math.floor(Date.now() / 3600000) * 3600000 + 3600000,
                ).toISOString(),
                temperature: 7.4,
                wind: 2.1,
              },
            ],
          },
          checked: Date.now(),
          failed: false,
          warnings: { data: null, checked: null, failed: true },
          warningRegion: null,
        },
      });
    }
    return route.fulfill({
      json: {
        available: false,
        forecast: { data: null, checked: null, failed: true },
        warnings: { data: null, checked: null, failed: true },
      },
    });
  });
  const response = await page.goto("/en/services");
  expect(response?.headers()["permissions-policy"]).toBe(
    "camera=(), microphone=(), geolocation=(self)",
  );
  await page.evaluate(() =>
    Object.assign(window, { weatherNavigationMarker: true }),
  );
  const compact = page.getByRole("button", {
    name: "Explore Finland",
    exact: true,
  });
  if (await compact.isVisible()) await compact.click();
  const nav = (await page.getByRole("dialog").isVisible())
    ? page.getByRole("dialog")
    : page.locator(".explore-rail");
  await nav.getByRole("link", { name: /Weather/ }).click();
  await page.waitForURL(/\/en\/weather(?:-preview)?$/);
  expect(
    await page.evaluate(() => Reflect.get(window, "weatherNavigationMarker")),
  ).toBe(true);
  expect(requests).toBe(0);
  await chooseOption(
    page.getByRole("combobox", { name: "Municipality" }),
    "location",
  );
  await expect.poll(() => requests).toBe(1);
  expect(page.url()).not.toContain("62.24");
});
