import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { chooseOption } from "./select-helper";
import { chooseTheme } from "./theme-helper";
import type { WeatherResponse } from "../../src/lib/weather/model";
function data(place = "helsinki"): WeatherResponse {
  const now = Date.now();
  return {
    place: place as WeatherResponse["place"],
    mode: "live",
    forecast: {
      checked: now,
      failed: false,
      data: {
        generated: new Date(now).toISOString(),
        latitude: 60.16952,
        longitude: 24.93545,
        points: [
          {
            time: new Date(Math.floor(now / 3600000) * 3600000).toISOString(),
            temperature: 8.2,
            wind: 3.1,
          },
        ],
      },
    },
    warnings: {
      checked: now,
      failed: false,
      data: {
        published: new Date(now).toISOString(),
        items: [
          {
            id: "a",
            sent: new Date(now).toISOString(),
            language: "en-GB",
            event: "Wind",
            headline: "Test future regional wind warning",
            description: "Example warning description",
            severity: "Moderate",
            onset: new Date(now + 7200000).toISOString(),
            expires: new Date(now + 10800000).toISOString(),
            areas: ["Uusimaa"],
            regions: ["FI-18"],
          },
        ],
      },
    },
  };
}
test("warning validity and freshness age without network polling", async ({
  page,
}) => {
  await page.clock.install();
  let requests = 0;
  await page.route("**/api/weather-preview?*", (route) => {
    requests++;
    return route.fulfill({ json: data() });
  });
  await page.goto("/en/weather-preview");
  await page.getByRole("tab", { name: /Regional warnings/ }).click();
  await expect(page.getByText("Upcoming", { exact: true })).toBeVisible();
  await expect(page.getByText("In effect", { exact: true })).toHaveCount(0);
  // Development Strict Mode may mount twice; elapsed time must add no requests.
  const initialRequests = requests;
  await page.clock.fastForward(6 * 60000);
  await expect(
    page.getByText("Previously reported", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "We cannot confirm current warnings. Check FMI before making weather-sensitive plans.",
    ),
  ).toBeVisible();
  expect(requests).toBe(initialRequests);
  await page.clock.fastForward(25 * 60000);
  await expect(
    page.getByText("Test future regional wind warning", { exact: false }),
  ).toHaveCount(0);
});
test("missing and failed data never means no warnings; refresh retains prior forecast", async ({
  page,
}) => {
  let failed = false;
  await page.route("**/api/weather-preview?*", (route) =>
    failed ? route.fulfill({ status: 503 }) : route.fulfill({ json: data() }),
  );
  await page.goto("/en/weather-preview");
  await expect(
    page
      .locator(".weather-selected-hour")
      .getByText("8.2 °C", { exact: false }),
  ).toBeVisible();
  failed = true;
  await page.getByRole("button", { name: "Check for updates" }).click();
  await expect(
    page.getByText("Weather could not be loaded. Check FMI directly."),
  ).toBeVisible();
  await expect(
    page
      .locator(".weather-selected-hour")
      .getByText("8.2 °C", { exact: false }),
  ).toBeVisible();
  await page.getByRole("tab", { name: /Regional warnings/ }).click();
  await expect(
    page.getByText("Previously reported", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByText("No usable forecast is available for this period."),
  ).toBeVisible();
  await expect(
    page.getByText("No matching regional warnings in this feed.", {
      exact: false,
    }),
  ).toHaveCount(0);
});
test("preview controls and cards work on mobile and in both themes", async ({
  page,
}, testInfo) => {
  await page.route("**/api/weather-preview?*", (route) =>
    route.fulfill({
      json: data(new URL(route.request().url()).searchParams.get("place")!),
    }),
  );
  await page.goto("/en/weather-preview");
  await expect(
    page
      .locator(".weather-selected-hour")
      .getByText("8.2 °C", { exact: false }),
  ).toBeVisible();
  await chooseOption(
    page.getByRole("combobox", { name: "Municipality" }),
    "rovaniemi",
  );
  await page.getByRole("tab", { name: /Regional warnings/ }).click();
  await expect(page.getByText("Lappi", { exact: true })).toBeVisible();
  await expect(
    page.getByText("No matching regional warnings in this feed.", {
      exact: false,
    }),
  ).toBeVisible();
  for (const theme of ["light", "dark"] as const) {
    await chooseTheme(page, theme);
    expect(
      (
        await new AxeBuilder({ page })
          .include(".weather-preview")
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page
      .locator(".weather-preview")
      .screenshot({ path: testInfo.outputPath(`weather-${theme}.png`) });
  }
});

test("21:42 Helsinki keeps current hour, night symbols and next-day forecasts", async ({
  page,
}) => {
  const now = Date.parse("2026-10-15T18:42:00Z");
  await page.clock.install({ time: now });
  await page.route("**/api/weather-preview?*", (r) =>
    r.fulfill({
      json: {
        place: "helsinki",
        mode: "live",
        forecast: {
          checked: now,
          failed: false,
          data: {
            generated: new Date(now).toISOString(),
            latitude: 60,
            longitude: 25,
            points: Array.from({ length: 26 }, (_, i) => ({
              time: new Date(
                Date.parse("2026-10-15T18:00:00Z") + i * 3600000,
              ).toISOString(),
              temperature: 3,
              wind: 2,
              symbol: i === 0 ? 101 : 137,
              precipitation: i === 1 ? null : 0.2,
            })),
          },
        },
        warnings: { checked: null, failed: true, data: null },
      },
    }),
  );
  await page.goto("/en/weather-preview");
  const forecast = page.locator("#weather-panel-forecast");
  await forecast
    .getByText("Exact hourly forecast values", { exact: true })
    .first()
    .click();
  await expect(forecast.locator("tbody tr")).toHaveCount(25);
  await expect(
    forecast.getByText("Current hour forecast", { exact: true }),
  ).toBeVisible();
  await expect(forecast.locator("time").first()).toHaveAttribute(
    "datetime",
    "2026-10-15T18:00:00.000Z",
  );
  await expect(forecast).toContainText("21:42");
  await expect(forecast.locator(".weather-symbol-clear")).toHaveCount(1);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const chart = forecast.locator(".shared-echart");
  await chart.scrollIntoViewIfNeeded();
  await expect(chart.locator("svg")).toBeVisible();
  const chartBounds = await chart.boundingBox();
  await page.mouse.move(
    chartBounds!.x + chartBounds!.width * 0.5,
    chartBounds!.y + 130,
  );
  await expect(chart.getByText("Wind: 2 m/s", { exact: true })).toBeVisible();
  const tooltipTemperature = await chart
    .getByText("Temperature: 3 °C", { exact: true })
    .boundingBox();
  const tooltipWind = await chart
    .getByText("Wind: 2 m/s", { exact: true })
    .boundingBox();
  const tooltipRain = await chart
    .getByText("Hourly precipitation: 0.2 mm/h", { exact: true })
    .boundingBox();
  expect(tooltipTemperature!.y).toBeLessThan(tooltipWind!.y);
  expect(tooltipWind!.y).toBeLessThan(tooltipRain!.y);
  const legendText = await chart.locator("svg text").allTextContents();
  expect(legendText.indexOf("Temperature (°C)")).toBeLessThan(
    legendText.indexOf("Wind (m/s)"),
  );
  expect(legendText.indexOf("Wind (m/s)")).toBeLessThan(
    legendText.indexOf("Hourly precipitation (mm/h)"),
  );

  for (const theme of ["light", "dark"]) {
    await page.evaluate(
      (t) => document.documentElement.setAttribute("data-theme", t),
      theme,
    );
    for (const n of [6, 12, 24]) {
      const button = forecast.getByRole("button", {
        name: `${n} h`,
        exact: true,
      });
      await button.click();
      await expect(button).toHaveAttribute("aria-pressed", "true");
      await expect(chart.locator("svg")).toBeVisible();
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect(
      (
        await new AxeBuilder({ page })
          .include(".weather-forecast-chart")
          .analyze()
      ).violations,
    ).toEqual([]);
  }
  const windLegend = chart.getByText("Wind (m/s)", { exact: true });
  const activeFill = await windLegend.getAttribute("fill");
  await windLegend.click();
  await expect(windLegend).not.toHaveAttribute("fill", activeFill!);
  const inactiveFill = await windLegend.getAttribute("fill");
  await forecast.getByRole("button", { name: "6 h", exact: true }).click();
  await expect(windLegend).toHaveAttribute("fill", inactiveFill!);
  const hoverForecast = async () => {
    const bounds = await chart.boundingBox();
    await page.mouse.move(bounds!.x + bounds!.width * 0.5, bounds!.y + 130);
  };
  await hoverForecast();
  await expect(chart.getByText("Wind: 2 m/s", { exact: true })).toHaveCount(0);
  await expect(
    chart.getByText("Temperature: 3 °C", { exact: true }),
  ).toBeVisible();
  await windLegend.click();
  await expect(windLegend).toHaveAttribute("fill", activeFill!);
  await hoverForecast();
  await expect(chart.getByText("Wind: 2 m/s", { exact: true })).toBeVisible();
  const began = Date.now();
  await forecast
    .getByRole("combobox", { name: "Choose an hour" })
    .selectOption("1");
  await expect(forecast.locator(".weather-selected-hour")).toContainText(
    "Hourly precipitation: Not available",
  );
  console.log("Forecast time selection ms", Date.now() - began);

  expect(
    await forecast
      .locator(".weather-drops")
      .first()
      .evaluate((e) => getComputedStyle(e).animationName),
  ).toBe("none");
});

test("forecast tabs default to full width and switch by keyboard without fetching", async ({
  page,
}) => {
  let requests = 0;
  await page.route("**/api/weather-preview?*", (route) => {
    requests++;
    return route.fulfill({ json: data() });
  });
  await page.goto("/en/weather-preview");
  const forecast = page.getByRole("tab", {
    name: "Next 24 hours",
    exact: true,
  });
  const warnings = page.getByRole("tab", { name: /Regional warnings/ });
  await expect(forecast).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#weather-panel-forecast")).toBeVisible();
  await expect(page.locator("#weather-panel-warnings")).toBeHidden();
  const width = await page.locator(".weather-tabs").boundingBox();
  expect(
    (await page.locator("#weather-panel-forecast").boundingBox())!.width,
  ).toBeCloseTo(width!.width, 0);
  const before = requests;
  await forecast.focus();
  await page.keyboard.press("ArrowRight");
  await expect(warnings).toBeFocused();
  await expect(page.locator("#weather-panel-warnings")).toBeVisible();
  await page.keyboard.press("Home");
  await expect(forecast).toBeFocused();
  await expect(page.locator("#weather-panel-forecast")).toBeVisible();
  expect(requests).toBe(before);
});

test("initial missing forecast recovers automatically once without polling", async ({
  page,
}) => {
  await page.clock.install();
  let ready = false;
  let requests = 0;
  await page.route("**/api/weather-preview?*", (route) => {
    requests++;
    const result = data();
    if (!ready) result.forecast = { data: null, checked: null, failed: true };
    return route.fulfill({ json: result });
  });
  await page.goto("/en/weather-preview");
  await expect(
    page.getByText("No usable forecast is available for this period."),
  ).toBeVisible();
  ready = true;
  await page.clock.fastForward(65_001);
  await expect(
    page
      .locator(".weather-selected-hour")
      .getByText("8.2 °C", { exact: false }),
  ).toBeVisible();
  const recovered = requests;
  await page.clock.fastForward(180_000);
  expect(requests).toBe(recovered);
});

test("hour selector exposes every timestamp and native chart range renders", async ({
  page,
}) => {
  await page.route("**/api/weather-preview?*", (route) =>
    route.fulfill({ json: data() }),
  );
  await page.goto("/en/weather-preview");
  const picker = page.getByRole("combobox", { name: "Choose an hour" });
  await expect(picker.locator("option")).toHaveCount(25);
  await picker.selectOption("12");
  await expect(picker).toHaveValue("12");
  await expect(page.locator(".weather-selected-hour strong")).toHaveText(
    await picker.locator("option:checked").innerText(),
  );
  await page.locator(".weather-forecast-chart").scrollIntoViewIfNeeded();
  await expect(page.locator(".weather-forecast-chart svg:not(.weather-symbol)")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("municipality changes wait for coordinates before fetching station history", async ({ page }) => {
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  const historyRequests: string[] = [];
  await page.route("**/api/weather-preview/history**", async route => {
    const station = new URL(route.request().url()).searchParams.get("station");
    if (station) historyRequests.push(station);
    await route.fulfill({ json: station
      ? { available: true, months: [], end: "2026-10-14" }
      : { available: true, end: "2026-10-14", stations: [
        { stationId: "100971", name: "Helsinki", region: "Uusimaa", latitude: 60.17, longitude: 24.94 },
        { stationId: "137208", name: "Jyväskylä", region: "Central Finland", latitude: 62.24, longitude: 25.74 },
      ] } });
  });
  await page.route("**/api/weather-preview?*", async route => {
    const place = new URL(route.request().url()).searchParams.get("place")!;
    const response = data(place);
    if (place === "jyvaskyla") {
      await pending;
      response.forecast.data!.latitude = 62.24;
      response.forecast.data!.longitude = 25.74;
    }
    await route.fulfill({ json: response });
  });
  await page.goto("/en/weather-preview");
  await expect.poll(() => historyRequests).toEqual(["100971"]);
  await chooseOption(page.getByRole("combobox", { name: "Municipality", exact: true }), "jyvaskyla");
  await expect(page.locator('.weather-history-section .weather-skeleton')).toBeVisible();
  expect(historyRequests).toEqual(["100971"]);
  release();
  await expect.poll(() => historyRequests).toEqual(["100971", "137208"]);
  await expect(page.getByRole("combobox", { name: "Observation station", exact: true })).toHaveValue("Jyväskylä — Central Finland");
});
