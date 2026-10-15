import { test, expect } from "@playwright/test";
import { chooseOption } from "./select-helper";
test("location is opt-in, posted without URL coordinates, and history shows real missing coverage", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({
    latitude: 60.170123,
    longitude: 24.941234,
    accuracy: 50,
  });
  await page.route("**/api/weather-preview?*", (r) =>
    r.fulfill({
      json: {
        place: "helsinki",
        mode: "live",
        forecast: { data: null, checked: null, failed: true },
        warnings: { data: null, checked: null, failed: true },
      },
    }),
  );
  let calls = 0;
  await page.route("**/api/weather-preview/location", async (r) => {
    calls++;
    expect(r.request().method()).toBe("POST");
    expect(r.request().url()).not.toContain("60.17");
    expect(r.request().postDataJSON()).toEqual({
      latitude: 60.170123,
      longitude: 24.941234,
      accuracy: 50,
    });
    await r.fulfill({
      json: {
        checked: Date.now(),
        failed: false,
        data: {
          generated: new Date().toISOString(),
          latitude: 60.17012,
          longitude: 24.94123,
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
      },
    });
  });
  await page.goto("/en/weather-preview");
  await page.addStyleTag({
    content: "html { scroll-behavior: auto !important; }",
  });
  expect(calls).toBe(0);
  await chooseOption(
    page.getByRole("combobox", { name: "Municipality" }),
    "location",
  );
  await page
    .locator("#weather-panel-forecast")
    .getByText("Exact hourly forecast values", { exact: true })
    .first()
    .click();
  await expect(
    page
      .locator("#weather-panel-forecast")
      .getByText("7.4 °C", { exact: true }),
  ).toBeVisible();
  expect(calls).toBe(1);
  await expect(
    page.getByText("Device location accuracy", { exact: false }),
  ).toContainText("50 m");
  await expect(
    page.getByRole("combobox", { name: "Observation station" }),
  ).toBeVisible();
  await expect(
    page.getByRole("combobox", { name: "History year" }),
  ).toHaveValue("2026");
  await expect(
    page.getByRole("combobox", { name: "Municipality" }),
  ).toHaveValue("Weather near me");
  await expect(page.locator("#location-weather-title")).toHaveCount(0);
  await chooseOption(
    page.getByRole("combobox", { name: "History year" }),
    "2025",
  );
  await expect(page.getByText("January 2025", { exact: true })).toBeVisible();
  await page
    .locator("#weather-history-title")
    .evaluate((el) =>
      el.scrollIntoView({ block: "start", behavior: "instant" }),
    );
  await chooseOption(
    page.getByRole("combobox", { name: "Observation station" }),
    "101928",
  );
  const history = page.locator(
    'section[aria-labelledby="weather-history-title"]',
  );
  await expect(
    history.getByText("January 2025", { exact: true }),
  ).toBeVisible();
  await expect(
    history.getByRole("row").filter({ hasText: "January 2025" }),
  ).toContainText("Not available");
  await chooseOption(
    page.getByRole("combobox", { name: "History year" }),
    "2026",
  );
  await expect(
    history.getByText("October 2026", { exact: true }),
  ).toBeVisible();
  await expect(history.getByText("November 2026", { exact: true })).toHaveCount(
    0,
  );
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).some((k) =>
        /weather|location|latitude/i.test(k),
      ),
    ),
  ).toBe(false);
});
test("denied location leaves manual selection available", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "geolocation", {
      value: {
        getCurrentPosition: (_ok: unknown, fail: (e: unknown) => void) =>
          fail({ code: 1 }),
      },
    }),
  );
  await page.route("**/api/weather-preview?*", (r) =>
    r.fulfill({
      json: {
        place: "helsinki",
        mode: "live",
        forecast: { data: null, checked: null, failed: true },
        warnings: { data: null, checked: null, failed: true },
      },
    }),
  );
  await page.goto("/en/weather-preview");
  await page.addStyleTag({
    content: "html { scroll-behavior: auto !important; }",
  });
  const locationPicker = page.getByRole("combobox", { name: "Municipality" });
  await locationPicker.click();
  await locationPicker.fill("Weather near me");
  await page.getByRole("option", { name: "Weather near me", exact: true }).click();
  await expect(locationPicker).toHaveValue("Helsinki");
  await expect(
    page.getByText("Location forecast unavailable.", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("combobox", { name: "Municipality" }),
  ).toBeEnabled();
});

test("nearby history follows coordinates once and preserves manual choices on refresh", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 62.24, longitude: 25.75 });
  await page.route("**/api/weather-preview?*", (r) =>
    r.fulfill({
      json: {
        place: "helsinki",
        mode: "live",
        forecast: { data: null, checked: null, failed: true },
        warnings: { data: null, checked: null, failed: true },
      },
    }),
  );
  await page.route("**/api/weather-preview/history*", (r) =>
    r.fulfill({
      json: {
        available: true,
        end: "2026-10-14",
        stations: [
          {
            stationId: "100971",
            name: "Helsinki",
            region: "Uusimaa",
            latitude: 60.17,
            longitude: 24.94,
          },
          {
            stationId: "101339",
            name: "Jyväskylä",
            region: "Central Finland",
            latitude: 62.24,
            longitude: 25.75,
          },
        ],
        months: [],
      },
    }),
  );
  await page.route("**/api/weather-preview/location", (r) =>
    r.fulfill({
      json: {
        checked: Date.now(),
        failed: false,
        data: {
          generated: new Date().toISOString(),
          latitude: 62.24,
          longitude: 25.75,
          points: [
            {
              time: new Date(
                Math.floor(Date.now() / 3600000) * 3600000,
              ).toISOString(),
              temperature: 5,
              wind: 2,
            },
          ],
        },
      },
    }),
  );
  await page.goto("/en/weather-preview");
  await chooseOption(
    page.getByRole("combobox", { name: "Municipality" }),
    "location",
  );
  const station = page.getByRole("combobox", { name: "Observation station" });
  const year = page.getByRole("combobox", { name: "History year" });
  await expect(station).toHaveValue("Jyväskylä — Central Finland");
  await expect(year).toHaveValue("2026");
  await chooseOption(station, "100971");
  await chooseOption(year, "2025");
  await page.getByRole("button", { name: "Check for updates" }).click();
  await expect(
    page.getByRole("button", { name: "Check for updates", exact: true }),
  ).toBeEnabled();
  await expect(station).toHaveValue("Helsinki — Uusimaa");
  await expect(year).toHaveValue("2025");
  await page.getByRole("tab", { name: /Regional warnings/ }).click();
  await expect(page.locator("#weather-panel-warnings")).toContainText(
    "Warning region could not be confirmed",
  );
});


test("city selection picks nearby station and aligned controls use one location selector", async ({page}) => {
  await page.route("**/api/weather-preview?*", r => {
    const place = new URL(r.request().url()).searchParams.get("place");
    return r.fulfill({json:{place,mode:"live",forecast:{checked:Date.now(),failed:false,data:{generated:new Date().toISOString(),latitude:place === "jyvaskyla" ? 62.24 : 60.17,longitude:place === "jyvaskyla" ? 25.75 : 24.94,points:[]}},warnings:{data:null,checked:null,failed:true}}});
  });
  await page.route("**/api/weather-preview/history*", r => r.fulfill({json:{available:true,end:"2026-10-14",stations:[{stationId:"100971",name:"Helsinki",region:"Uusimaa",latitude:60.17,longitude:24.94},{stationId:"101339",name:"Jyväskylä",region:"Central Finland",latitude:62.24,longitude:25.75}],months:[]}}));
  await page.goto("/en/weather-preview");
  const city = page.getByRole("combobox",{name:"Municipality"});
  const station = page.getByRole("combobox",{name:"Observation station"});
  await expect(station).toHaveValue("Helsinki — Uusimaa");
  await chooseOption(city,"jyvaskyla");
  await expect(station).toHaveValue("Jyväskylä — Central Finland");
  await expect(page.getByRole("button",{name:"Use my location"})).toHaveCount(0);
  const inputBox = await city.boundingBox();
  const buttonBox = await page.getByRole("button",{name:"Check for updates"}).boundingBox();
  if (page.viewportSize()!.width > 600) expect(Math.abs(inputBox!.y + inputBox!.height - buttonBox!.y - buttonBox!.height)).toBeLessThan(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
